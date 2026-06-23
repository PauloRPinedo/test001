const bcrypt = require('bcryptjs');
const { query } = require('../config/database');
const asyncHandler = require('../utils/asyncHandler');
const AppError = require('../utils/AppError');

const PASSWORD_SALT_ROUNDS = 12;

const strongPassword = (v) =>
  typeof v === 'string' && v.length >= 8 &&
  /[A-Z]/.test(v) && /[a-z]/.test(v) && /[0-9]/.test(v) && /[^A-Za-z0-9]/.test(v);

// GET /api/users — admin
const getUsers = asyncHandler(async (req, res) => {
  const { search, role } = req.query;
  const conditions = [];
  const values     = [];
  let   idx        = 1;

  if (search) {
    conditions.push(`(name ILIKE $${idx} OR email ILIKE $${idx})`);
    values.push(`%${search}%`);
    idx++;
  }
  if (role) {
    conditions.push(`role = $${idx++}`);
    values.push(role);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const result = await query(
    `SELECT u.id, u.name, u.email, u.role, u.avatar_url, u.is_active, u.joined_at,
            (SELECT COUNT(*) FROM saved_projects sp WHERE sp.user_id = u.id) AS saved_count
     FROM users u ${where}
     ORDER BY u.joined_at DESC`,
    values
  );
  res.json({ users: result.rows });
});

// GET /api/users/:id — admin
const getUserById = asyncHandler(async (req, res) => {
  const result = await query(
    'SELECT id, name, email, role, avatar_url, bio, joined_at FROM users WHERE id = $1',
    [req.params.id]
  );
  if (!result.rows.length) throw AppError.notFound('Usuário não encontrado.');
  res.json({ user: result.rows[0] });
});

// PATCH /api/users/:id/status — admin
const toggleUserStatus = asyncHandler(async (req, res) => {
  if (Number(req.params.id) === req.user.id) {
    throw AppError.badRequest('Você não pode desativar sua própria conta.');
  }
  const result = await query(
    'UPDATE users SET is_active = NOT is_active WHERE id = $1 RETURNING id, name, is_active',
    [req.params.id]
  );
  if (!result.rows.length) throw AppError.notFound('Usuário não encontrado.');
  const u = result.rows[0];
  res.json({ message: `Usuário ${u.is_active ? 'ativado' : 'desativado'}.`, user: u });
});

// PATCH /api/users/:id/role — admin
// Admin may switch a user between 'student' and 'teacher'. Promoting to 'admin'
// is intentionally not exposed via API: the platform has a single admin, bootstrapped via seed.
const updateUserRole = asyncHandler(async (req, res) => {
  const { role } = req.body;
  if (!['student', 'teacher'].includes(role)) {
    throw AppError.badRequest('Role inválida. Use "student" ou "teacher".');
  }
  // Target must not be the current admin user.
  if (Number(req.params.id) === req.user.id) {
    throw AppError.badRequest('Você não pode alterar sua própria função.');
  }
  // Prevent demoting another admin (defensive: there should only be one).
  const target = await query('SELECT role FROM users WHERE id = $1', [req.params.id]);
  if (!target.rows.length) throw AppError.notFound('Usuário não encontrado.');
  if (target.rows[0].role === 'admin') {
    throw AppError.forbidden('Não é possível alterar a função do admin.', 'IMMUTABLE_ADMIN');
  }

  const result = await query(
    'UPDATE users SET role = $1 WHERE id = $2 RETURNING id, name, email, role',
    [role, req.params.id]
  );
  res.json({ message: 'Função atualizada.', user: result.rows[0] });
});

// POST /api/users — admin creates student or teacher
const createUser = asyncHandler(async (req, res) => {
  const { name, email, password, role } = req.body;
  if (!name || !name.trim()) throw AppError.badRequest('Nome é obrigatório.');
  if (!email)                throw AppError.badRequest('E-mail é obrigatório.');
  if (!strongPassword(password)) {
    throw AppError.unprocessable(
      'A senha precisa ter 8+ caracteres, com maiúscula, minúscula, número e caractere especial.',
      'WEAK_PASSWORD'
    );
  }
  if (!['student', 'teacher'].includes(role)) {
    throw AppError.badRequest('Função inválida. Use "student" ou "teacher".');
  }

  const normalized = email.toLowerCase().trim();
  const exists = await query('SELECT id FROM users WHERE email = $1', [normalized]);
  if (exists.rows.length) throw AppError.conflict('Este e-mail já está cadastrado.', 'EMAIL_TAKEN');

  const hash = await bcrypt.hash(password, PASSWORD_SALT_ROUNDS);
  const result = await query(
    `INSERT INTO users (name, email, password, role)
     VALUES ($1, $2, $3, $4)
     RETURNING id, name, email, role, avatar_url, is_active, joined_at`,
    [name.trim(), normalized, hash, role]
  );
  res.status(201).json({ message: 'Usuário criado.', user: result.rows[0] });
});

// DELETE /api/users/:id — admin
const deleteUser = asyncHandler(async (req, res) => {
  if (Number(req.params.id) === req.user.id) {
    throw AppError.badRequest('Você não pode excluir sua própria conta.');
  }
  const target = await query('SELECT role FROM users WHERE id = $1', [req.params.id]);
  if (!target.rows.length) throw AppError.notFound('Usuário não encontrado.');
  if (target.rows[0].role === 'admin') {
    throw AppError.forbidden('Não é possível excluir o admin.', 'IMMUTABLE_ADMIN');
  }
  await query('DELETE FROM users WHERE id = $1', [req.params.id]);
  res.json({ message: 'Usuário excluído.' });
});

// PATCH /api/users/:id — admin edits name/email/role of student or teacher
const updateUser = asyncHandler(async (req, res) => {
  const { name, email, role } = req.body;
  const target = await query('SELECT role FROM users WHERE id = $1', [req.params.id]);
  if (!target.rows.length) throw AppError.notFound('Usuário não encontrado.');
  if (target.rows[0].role === 'admin' && Number(req.params.id) !== req.user.id) {
    throw AppError.forbidden('Não é possível editar o admin.', 'IMMUTABLE_ADMIN');
  }

  const updates = [];
  const values  = [];
  let   idx     = 1;
  if (name)  { updates.push(`name = $${idx++}`);  values.push(name.trim()); }
  if (email) { updates.push(`email = $${idx++}`); values.push(email.toLowerCase().trim()); }
  if (role && target.rows[0].role !== 'admin') {
    if (!['student', 'teacher'].includes(role)) {
      throw AppError.badRequest('Função inválida.');
    }
    updates.push(`role = $${idx++}`); values.push(role);
  }
  if (!updates.length) throw AppError.badRequest('Nenhum campo para atualizar.');

  values.push(req.params.id);
  const result = await query(
    `UPDATE users SET ${updates.join(', ')} WHERE id = $${idx}
     RETURNING id, name, email, role, avatar_url, is_active, joined_at`,
    values
  );
  res.json({ message: 'Usuário atualizado.', user: result.rows[0] });
});

module.exports = { getUsers, getUserById, toggleUserStatus, updateUserRole, createUser, updateUser, deleteUser };
