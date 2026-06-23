const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt    = require('jsonwebtoken');
const { query } = require('../config/database');
const asyncHandler = require('../utils/asyncHandler');
const AppError = require('../utils/AppError');
const logger = require('../utils/logger');
const { sendPasswordResetEmail } = require('../utils/mailer');

const PASSWORD_SALT_ROUNDS = 12;
const RESET_TOKEN_TTL_MS = 60 * 60 * 1000; // 1h

// Same rules enforced by the frontend; defensive validation server-side.
function isStrongPassword(pw) {
  if (typeof pw !== 'string' || pw.length < 8) return false;
  return /[A-Z]/.test(pw) && /[a-z]/.test(pw) && /[0-9]/.test(pw) && /[^A-Za-z0-9]/.test(pw);
}

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

const signToken = (user) =>
  jwt.sign(
    { id: user.id, email: user.email, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );

const formatUser = (user) => ({
  id:         user.id,
  name:       user.name,
  email:      user.email,
  role:       user.role,
  avatar_url: user.avatar_url,
  joined_at:  user.joined_at,
});

// POST /api/auth/register
const register = asyncHandler(async (req, res) => {
  const { name, email, password, role, invitation_code: invitationCode } = req.body;
  const normalizedEmail = email.toLowerCase();

  // Resolve target role. Public registration may only create 'student' or 'teacher'.
  // 'admin' is bootstrapped exclusively via the seed script.
  let finalRole = 'student';
  if (role === 'teacher' || role === 'admin') {
    if (role === 'admin') {
      throw AppError.forbidden('Registro de admin não permitido pela API pública.', 'ADMIN_REG_BLOCKED');
    }
    const expected = process.env.TEACHER_INVITATION_CODE;
    if (!expected) {
      throw AppError.forbidden('Registro de docentes não está habilitado nesta instância.', 'TEACHER_REG_DISABLED');
    }
    if (!invitationCode || invitationCode !== expected) {
      throw AppError.forbidden('Código de convite de docente inválido.', 'BAD_INVITATION_CODE');
    }
    finalRole = 'teacher';
  }

  const exists = await query('SELECT id FROM users WHERE email = $1', [normalizedEmail]);
  if (exists.rows.length) throw AppError.conflict('Este e-mail já está cadastrado.', 'EMAIL_TAKEN');

  const hash = await bcrypt.hash(password, PASSWORD_SALT_ROUNDS);
  const result = await query(
    `INSERT INTO users (name, email, password, role)
     VALUES ($1, $2, $3, $4)
     RETURNING id, name, email, role, avatar_url, joined_at`,
    [name.trim(), normalizedEmail, hash, finalRole]
  );

  const user  = result.rows[0];
  const token = signToken(user);
  res.status(201).json({ message: 'Conta criada com sucesso!', token, user: formatUser(user) });
});

// POST /api/auth/login
const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const result = await query(
    'SELECT * FROM users WHERE email = $1 AND is_active = TRUE',
    [email.toLowerCase()]
  );
  if (!result.rows.length) throw AppError.unauthorized('E-mail ou senha incorretos.', 'BAD_CREDENTIALS');

  const user = result.rows[0];
  const passwordMatch = await bcrypt.compare(password, user.password);
  if (!passwordMatch) throw AppError.unauthorized('E-mail ou senha incorretos.', 'BAD_CREDENTIALS');

  const token = signToken(user);
  res.json({ message: 'Login realizado com sucesso!', token, user: formatUser(user) });
});

// GET /api/auth/me
const getMe = asyncHandler(async (req, res) => {
  const result = await query(
    'SELECT id, name, email, role, avatar_url, bio, joined_at FROM users WHERE id = $1',
    [req.user.id]
  );
  if (!result.rows.length) throw AppError.notFound('Usuário não encontrado.');
  res.json({ user: result.rows[0] });
});

// PATCH /api/auth/me
const updateMe = asyncHandler(async (req, res) => {
  const { name, bio, password } = req.body;
  const updates = [];
  const values  = [];
  let   idx     = 1;

  if (name)              { updates.push(`name = $${idx++}`); values.push(name.trim()); }
  if (bio !== undefined) { updates.push(`bio = $${idx++}`);  values.push(bio); }
  if (password) {
    const hash = await bcrypt.hash(password, PASSWORD_SALT_ROUNDS);
    updates.push(`password = $${idx++}`);
    values.push(hash);
  }

  if (!updates.length) throw AppError.badRequest('Nenhum campo para atualizar.');

  values.push(req.user.id);
  const result = await query(
    `UPDATE users SET ${updates.join(', ')} WHERE id = $${idx}
     RETURNING id, name, email, role, avatar_url, bio, joined_at`,
    values
  );
  res.json({ message: 'Perfil atualizado!', user: result.rows[0] });
});

// POST /api/auth/me/avatar
const updateAvatar = asyncHandler(async (req, res) => {
  if (!req.file) throw AppError.badRequest('Nenhuma imagem enviada.');
  const avatarUrl = `/uploads/${req.file.filename}`;
  await query('UPDATE users SET avatar_url = $1 WHERE id = $2', [avatarUrl, req.user.id]);
  res.json({ message: 'Avatar atualizado!', avatar_url: avatarUrl });
});

// POST /api/auth/forgot-password — always returns 200 to avoid email enumeration.
const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;
  if (!email || typeof email !== 'string') {
    throw AppError.badRequest('E-mail é obrigatório.');
  }
  const normalizedEmail = email.toLowerCase().trim();

  const userRes = await query(
    'SELECT id, name, email FROM users WHERE email = $1 AND is_active = TRUE',
    [normalizedEmail]
  );

  if (userRes.rows.length) {
    const user = userRes.rows[0];

    // Invalidate previous unused tokens for the same user.
    await query(
      'UPDATE password_resets SET used_at = NOW() WHERE user_id = $1 AND used_at IS NULL',
      [user.id]
    );

    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = hashToken(rawToken);
    const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS);

    await query(
      'INSERT INTO password_resets (user_id, token_hash, expires_at) VALUES ($1, $2, $3)',
      [user.id, tokenHash, expiresAt]
    );

    const appUrl = process.env.APP_URL || 'http://localhost:3000';
    const resetUrl = `${appUrl}/pages/reset-password.html?token=${rawToken}`;

    try {
      const { delivered, mode } = await sendPasswordResetEmail({ to: user.email, resetUrl });
      logger.info('Password reset issued', { userId: user.id, delivered, mode });
      if (!delivered) {
        // Dev convenience: surface the link in the server log so the developer can copy it.
        logger.warn(`Reset link (dev): ${resetUrl}`);
      }
    } catch (err) {
      logger.error('Failed to send reset email', { userId: user.id, error: err.message });
      // Do not leak the failure to the caller.
    }
  } else {
    logger.info('Password reset requested for unknown email', { email: normalizedEmail });
  }

  res.json({ message: 'Se o e-mail estiver cadastrado, enviaremos um link de recuperação.' });
});

// POST /api/auth/reset-password
const resetPassword = asyncHandler(async (req, res) => {
  const { token, password } = req.body;
  if (!token || typeof token !== 'string') {
    throw AppError.badRequest('Token é obrigatório.', 'BAD_RESET_TOKEN');
  }
  if (!isStrongPassword(password)) {
    throw AppError.unprocessable(
      'A senha precisa ter ao menos 8 caracteres, com maiúscula, minúscula, número e caractere especial.',
      'WEAK_PASSWORD'
    );
  }

  const tokenHash = hashToken(token);
  const tokenRes = await query(
    `SELECT pr.id, pr.user_id, pr.expires_at, pr.used_at
     FROM password_resets pr
     WHERE pr.token_hash = $1`,
    [tokenHash]
  );

  if (!tokenRes.rows.length) {
    throw AppError.badRequest('Token inválido ou já utilizado.', 'BAD_RESET_TOKEN');
  }

  const row = tokenRes.rows[0];
  if (row.used_at) throw AppError.badRequest('Este token já foi utilizado.', 'TOKEN_USED');
  if (new Date(row.expires_at).getTime() < Date.now()) {
    throw AppError.badRequest('Token expirado. Solicite um novo link.', 'TOKEN_EXPIRED');
  }

  const hash = await bcrypt.hash(password, PASSWORD_SALT_ROUNDS);
  await query('UPDATE users SET password = $1 WHERE id = $2', [hash, row.user_id]);
  await query('UPDATE password_resets SET used_at = NOW() WHERE id = $1', [row.id]);

  logger.info('Password reset completed', { userId: row.user_id });
  res.json({ message: 'Senha atualizada com sucesso. Faça login com a nova senha.' });
});

module.exports = { register, login, getMe, updateMe, updateAvatar, forgotPassword, resetPassword };
