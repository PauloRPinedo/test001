const { query } = require('../config/database');
const asyncHandler = require('../utils/asyncHandler');

// GET /api/student/progress — aggregates and project-level progress for the current user
const getProgress = asyncHandler(async (req, res) => {
  const userId = req.user.id;

  const [saved, subs, perProject, recent, recommended] = await Promise.all([
    query('SELECT COUNT(*)::int AS total FROM saved_projects WHERE user_id = $1', [userId]),

    query(
      `SELECT
         COUNT(*) FILTER (WHERE status='pending')::int  AS pending,
         COUNT(*) FILTER (WHERE status='approved')::int AS approved,
         COUNT(*) FILTER (WHERE status='rejected')::int AS rejected,
         COUNT(*)::int                                  AS total
       FROM project_submissions WHERE user_id = $1`,
      [userId]
    ),

    // For each project the student has touched (enrolled OR submitted): steps total vs submitted/approved.
    // Enrolled-but-not-yet-submitted projects show up with 0 progress so they appear in the dashboard.
    query(
      `SELECT
         p.id, p.title, p.icon, p.difficulty, p.language, p.category,
         COALESCE(steps.total_steps, 0)::int  AS total_steps,
         COALESCE(my.submitted_steps, 0)::int AS submitted_steps,
         COALESCE(my.approved_steps,  0)::int AS approved_steps,
         GREATEST(my.last_at, mine.enrolled_at) AS last_submission_at
       FROM projects p
       JOIN (
         SELECT project_id, MAX(enrolled_at) AS enrolled_at
         FROM (
           SELECT project_id, enrolled_at          FROM project_enrollments  WHERE user_id = $1
           UNION ALL
           SELECT project_id, NULL::timestamptz    FROM project_submissions  WHERE user_id = $1
         ) u
         GROUP BY project_id
       ) mine ON mine.project_id = p.id
       LEFT JOIN (
         SELECT project_id, COUNT(*)::int AS total_steps
         FROM project_steps GROUP BY project_id
       ) steps ON steps.project_id = p.id
       LEFT JOIN (
         SELECT project_id,
                COUNT(*)::int                                  AS submitted_steps,
                COUNT(*) FILTER (WHERE status='approved')::int AS approved_steps,
                MAX(submitted_at)                              AS last_at
         FROM project_submissions
         WHERE user_id = $1
         GROUP BY project_id
       ) my ON my.project_id = p.id
       ORDER BY GREATEST(my.last_at, mine.enrolled_at) DESC NULLS LAST`,
      [userId]
    ),

    // Recent activity: latest submissions with project + step labels.
    query(
      `SELECT ps.id, ps.status, ps.submitted_at,
              p.id AS project_id, p.title AS project_title, p.icon AS project_icon,
              s.id AS step_id, s.title AS step_title, s.step_order
       FROM project_submissions ps
       JOIN projects p     ON p.id = ps.project_id
       JOIN project_steps s ON s.id = ps.step_id
       WHERE ps.user_id = $1
       ORDER BY ps.submitted_at DESC
       LIMIT 10`,
      [userId]
    ),

    // Recommendations: popular projects the user has not saved, submitted to, nor enrolled in.
    query(
      `SELECT p.id, p.title, p.description AS desc, p.icon, p.image_url,
              p.difficulty, p.language, p.category, p.time_est AS time,
              p.likes, p.is_featured AS featured,
              COALESCE(
                (SELECT ARRAY_AGG(t.tag ORDER BY t.id) FROM project_tags t WHERE t.project_id = p.id),
                '{}'::text[]
              ) AS tags
       FROM projects p
       WHERE p.id NOT IN (SELECT project_id FROM saved_projects      WHERE user_id = $1)
         AND p.id NOT IN (SELECT project_id FROM project_submissions  WHERE user_id = $1)
         AND p.id NOT IN (SELECT project_id FROM project_enrollments  WHERE user_id = $1)
       ORDER BY p.is_featured DESC, p.likes DESC, p.created_at DESC
       LIMIT 12`,
      [userId]
    ),
  ]);

  const projects = perProject.rows.map(p => ({
    ...p,
    progress_pct: p.total_steps > 0
      ? Math.round((p.approved_steps / p.total_steps) * 100)
      : 0,
    completed: p.total_steps > 0 && p.approved_steps === p.total_steps,
  }));

  res.json({
    saved_count: saved.rows[0].total,
    submissions: subs.rows[0],
    projects_in_progress: projects.filter(p => !p.completed),
    projects_completed:   projects.filter(p =>  p.completed),
    recent_activity:      recent.rows,
    recommended:          recommended.rows,
  });
});

module.exports = { getProgress };
