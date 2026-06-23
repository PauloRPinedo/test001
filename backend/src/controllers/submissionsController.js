const { query } = require('../config/database');
const asyncHandler = require('../utils/asyncHandler');
const AppError = require('../utils/AppError');

// POST /api/projects/:id/submissions/steps/:stepId/submit
const submitStep = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { id: projectId, stepId } = req.params;

  if (!req.file) throw AppError.badRequest('Nenhum arquivo enviado.');

  const stepCheck = await query(
    'SELECT id FROM project_steps WHERE id = $1 AND project_id = $2',
    [stepId, projectId]
  );
  if (!stepCheck.rows.length) throw AppError.notFound('Passo não encontrado neste projeto.');

  const fileUrl = `/uploads/${req.file.filename}`;

  const result = await query(
    `INSERT INTO project_submissions (user_id, project_id, step_id, file_url, status)
     VALUES ($1, $2, $3, $4, 'pending')
     ON CONFLICT (user_id, step_id)
     DO UPDATE SET file_url = EXCLUDED.file_url, status = 'pending', submitted_at = NOW()
     RETURNING *`,
    [userId, projectId, stepId, fileUrl]
  );

  res.status(201).json({ submission: result.rows[0] });
});

// GET /api/projects/:id/submissions
const getProjectSubmissions = asyncHandler(async (req, res) => {
  const result = await query(
    `SELECT step_id, file_url, status, submitted_at
     FROM project_submissions
     WHERE user_id = $1 AND project_id = $2
     ORDER BY submitted_at DESC`,
    [req.user.id, req.params.id]
  );
  res.json({ submissions: result.rows });
});

// GET /api/admin/submissions
const getAllSubmissions = asyncHandler(async (req, res) => {
  const { status } = req.query;
  const filters = [];
  const values  = [];
  if (status && ['pending', 'approved', 'rejected'].includes(status)) {
    filters.push(`s.status = $1`);
    values.push(status);
  }
  const where = filters.length ? `WHERE ${filters.join(' AND ')}` : '';

  const result = await query(
    `SELECT s.id, s.file_url, s.status, s.submitted_at,
            u.id   AS student_id,   u.name  AS student_name, u.email AS student_email,
            p.id   AS project_id,   p.title AS project_title,
            ps.id  AS step_id,      ps.title AS step_title
     FROM project_submissions s
     JOIN users u           ON u.id  = s.user_id
     JOIN projects p        ON p.id  = s.project_id
     JOIN project_steps ps  ON ps.id = s.step_id
     ${where}
     ORDER BY s.submitted_at DESC`,
    values
  );
  res.json({ submissions: result.rows });
});

// PATCH /api/admin/submissions/:id/status
const updateSubmissionStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;
  if (!['pending', 'approved', 'rejected'].includes(status)) {
    throw AppError.badRequest('Status inválido.');
  }
  const result = await query(
    'UPDATE project_submissions SET status = $1 WHERE id = $2 RETURNING *',
    [status, req.params.id]
  );
  if (!result.rows.length) throw AppError.notFound('Submissão não encontrada.');
  res.json({ submission: result.rows[0] });
});

module.exports = { submitStep, getProjectSubmissions, getAllSubmissions, updateSubmissionStatus };
