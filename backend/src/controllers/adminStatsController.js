const { query } = require('../config/database');
const asyncHandler = require('../utils/asyncHandler');

// GET /api/admin/stats
const getStats = asyncHandler(async (_req, res) => {
  const [projects, users, likes, saves, submissions] = await Promise.all([
    query('SELECT COUNT(*)::int AS total FROM projects'),
    query(`SELECT
             COUNT(*) FILTER (WHERE role = 'student')::int AS students,
             COUNT(*) FILTER (WHERE role = 'admin')::int   AS admins,
             COUNT(*)::int                                 AS total
           FROM users
           WHERE is_active = TRUE`),
    query('SELECT COUNT(*)::int AS total FROM project_likes'),
    query('SELECT COUNT(*)::int AS total FROM saved_projects'),
    query(`SELECT
             COUNT(*) FILTER (WHERE status = 'pending')::int  AS pending,
             COUNT(*) FILTER (WHERE status = 'approved')::int AS approved,
             COUNT(*) FILTER (WHERE status = 'rejected')::int AS rejected
           FROM project_submissions`),
  ]);

  res.json({
    projects:    projects.rows[0].total,
    students:    users.rows[0].students,
    admins:      users.rows[0].admins,
    total_users: users.rows[0].total,
    likes:       likes.rows[0].total,
    saves:       saves.rows[0].total,
    submissions: {
      pending:  submissions.rows[0].pending,
      approved: submissions.rows[0].approved,
      rejected: submissions.rows[0].rejected,
    },
  });
});

module.exports = { getStats };
