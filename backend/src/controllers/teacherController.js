const { query } = require('../config/database');
const asyncHandler = require('../utils/asyncHandler');
const AppError = require('../utils/AppError');

// GET /api/teacher/stats — aggregates scoped to the requesting teacher
const getStats = asyncHandler(async (req, res) => {
  const teacherId = req.user.id;

  const [projects, students, submissions] = await Promise.all([
    query('SELECT COUNT(*)::int AS total FROM projects WHERE author_id = $1', [teacherId]),
    query(
      `WITH my_projects AS (SELECT id FROM projects WHERE author_id = $1)
       SELECT COUNT(DISTINCT user_id)::int AS total
       FROM (
         SELECT user_id FROM project_enrollments  WHERE project_id IN (SELECT id FROM my_projects)
         UNION
         SELECT user_id FROM project_submissions WHERE project_id IN (SELECT id FROM my_projects)
       ) t`,
      [teacherId]
    ),
    query(
      `SELECT
         COUNT(*) FILTER (WHERE ps.status = 'pending')::int  AS pending,
         COUNT(*) FILTER (WHERE ps.status = 'approved')::int AS approved,
         COUNT(*) FILTER (WHERE ps.status = 'rejected')::int AS rejected,
         COUNT(*)::int                                       AS total
       FROM project_submissions ps
       JOIN projects p ON p.id = ps.project_id
       WHERE p.author_id = $1`,
      [teacherId]
    ),
  ]);

  res.json({
    projects:    projects.rows[0].total,
    students:    students.rows[0].total,
    submissions: submissions.rows[0],
  });
});

// GET /api/teacher/projects — teacher's own projects with submission counts
const getProjects = asyncHandler(async (req, res) => {
  const teacherId = req.user.id;
  const result = await query(
    `SELECT p.id, p.title, p.icon, p.difficulty, p.language, p.category,
            p.is_featured, p.likes, p.created_at,
            COALESCE(sc.pending,  0)::int AS pending,
            COALESCE(sc.approved, 0)::int AS approved,
            COALESCE(sc.rejected, 0)::int AS rejected,
            COALESCE(sc.total,    0)::int AS total_submissions
     FROM projects p
     LEFT JOIN (
       SELECT project_id,
              COUNT(*)                              AS total,
              COUNT(*) FILTER (WHERE status='pending')  AS pending,
              COUNT(*) FILTER (WHERE status='approved') AS approved,
              COUNT(*) FILTER (WHERE status='rejected') AS rejected
       FROM project_submissions
       GROUP BY project_id
     ) sc ON sc.project_id = p.id
     WHERE p.author_id = $1
     ORDER BY p.created_at DESC`,
    [teacherId]
  );
  res.json({ projects: result.rows });
});

// GET /api/teacher/students — students with any link (enrollment or submission) to my projects
const getStudents = asyncHandler(async (req, res) => {
  const teacherId = req.user.id;
  const result = await query(
    `WITH my_projects AS (
       SELECT id FROM projects WHERE author_id = $1
     ),
     enrolled AS (
       SELECT user_id, project_id, enrolled_at
       FROM project_enrollments
       WHERE project_id IN (SELECT id FROM my_projects)
     ),
     subs AS (
       SELECT user_id, project_id, status, submitted_at
       FROM project_submissions
       WHERE project_id IN (SELECT id FROM my_projects)
     ),
     touched AS (
       SELECT user_id FROM enrolled
       UNION
       SELECT user_id FROM subs
     )
     SELECT u.id, u.name, u.email, u.avatar_url, u.is_active, u.joined_at,
            COALESCE((SELECT COUNT(*)::int FROM subs s WHERE s.user_id = u.id), 0)                                       AS total_submissions,
            COALESCE((SELECT COUNT(*)::int FROM subs s WHERE s.user_id = u.id AND s.status='pending'),  0)               AS pending,
            COALESCE((SELECT COUNT(*)::int FROM subs s WHERE s.user_id = u.id AND s.status='approved'), 0)               AS approved,
            COALESCE((SELECT COUNT(*)::int FROM subs s WHERE s.user_id = u.id AND s.status='rejected'), 0)               AS rejected,
            COALESCE((SELECT COUNT(DISTINCT project_id)::int FROM enrolled e WHERE e.user_id = u.id), 0)                 AS enrolled_in,
            COALESCE((SELECT COUNT(DISTINCT project_id)::int FROM subs s WHERE s.user_id = u.id), 0)                     AS projects_involved,
            EXISTS(SELECT 1 FROM enrolled e WHERE e.user_id = u.id)                                                      AS is_enrolled,
            GREATEST(
              COALESCE((SELECT MAX(submitted_at) FROM subs s WHERE s.user_id = u.id), 'epoch'::timestamptz),
              COALESCE((SELECT MAX(enrolled_at)  FROM enrolled e WHERE e.user_id = u.id), 'epoch'::timestamptz)
            ) AS last_activity_at
     FROM users u
     WHERE u.role = 'student' AND u.id IN (SELECT user_id FROM touched)
     ORDER BY last_activity_at DESC`,
    [teacherId]
  );
  res.json({ students: result.rows });
});

// GET /api/teacher/submissions — all submissions for my projects
const getSubmissions = asyncHandler(async (req, res) => {
  const teacherId = req.user.id;
  const { status, project_id } = req.query;

  const filters = ['p.author_id = $1'];
  const values  = [teacherId];
  let   idx     = 2;

  if (status && ['pending', 'approved', 'rejected'].includes(status)) {
    filters.push(`ps.status = $${idx++}`); values.push(status);
  }
  if (project_id) {
    filters.push(`ps.project_id = $${idx++}`); values.push(parseInt(project_id));
  }

  const result = await query(
    `SELECT ps.id, ps.file_url, ps.status, ps.submitted_at,
            u.id   AS student_id,  u.name  AS student_name, u.email AS student_email,
            p.id   AS project_id,  p.title AS project_title, p.icon  AS project_icon,
            s.id   AS step_id,     s.title AS step_title,   s.step_order
     FROM project_submissions ps
     JOIN users u           ON u.id  = ps.user_id
     JOIN projects p        ON p.id  = ps.project_id
     JOIN project_steps s   ON s.id  = ps.step_id
     WHERE ${filters.join(' AND ')}
     ORDER BY ps.submitted_at DESC`,
    values
  );
  res.json({ submissions: result.rows });
});

// GET /api/teacher/available-projects — projects with no owner the teacher can claim
const getAvailableProjects = asyncHandler(async (_req, res) => {
  const result = await query(
    `SELECT p.id, p.title, p.description AS desc, p.icon, p.image_url,
            p.difficulty, p.language, p.category, p.time_est AS time,
            p.is_featured, p.likes, p.created_at,
            COALESCE(
              (SELECT ARRAY_AGG(t.tag ORDER BY t.id)
               FROM project_tags t WHERE t.project_id = p.id),
              '{}'::text[]
            ) AS tags
     FROM projects p
     WHERE p.author_id IS NULL
     ORDER BY p.created_at DESC`
  );
  res.json({ projects: result.rows });
});

// POST /api/teacher/projects/:id/claim — teacher adopts an unowned project
const claimProject = asyncHandler(async (req, res) => {
  const teacherId = req.user.id;
  const projectId = parseInt(req.params.id);
  if (!projectId) throw AppError.badRequest('ID de projeto inválido.');

  const result = await query(
    `UPDATE projects SET author_id = $1
     WHERE id = $2 AND author_id IS NULL
     RETURNING id, title, author_id`,
    [teacherId, projectId]
  );
  if (!result.rows.length) {
    // Differentiate: not found vs already taken
    const exists = await query('SELECT author_id FROM projects WHERE id = $1', [projectId]);
    if (!exists.rows.length) throw AppError.notFound('Projeto não encontrado.');
    throw AppError.conflict('Este projeto já possui autor.', 'PROJECT_TAKEN');
  }
  res.json({ message: 'Projeto adicionado à sua lista.', project: result.rows[0] });
});

// POST /api/teacher/projects/:id/release — teacher releases ownership
const releaseProject = asyncHandler(async (req, res) => {
  const teacherId = req.user.id;
  const projectId = parseInt(req.params.id);
  const result = await query(
    `UPDATE projects SET author_id = NULL
     WHERE id = $1 AND author_id = $2
     RETURNING id, title`,
    [projectId, teacherId]
  );
  if (!result.rows.length) {
    throw AppError.notFound('Projeto não encontrado entre os seus.');
  }
  res.json({ message: 'Projeto removido da sua lista.', project: result.rows[0] });
});

module.exports = {
  getStats, getProjects, getStudents, getSubmissions,
  getAvailableProjects, claimProject, releaseProject,
};
