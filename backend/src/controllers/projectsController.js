const { query, getClient } = require('../config/database');
const asyncHandler = require('../utils/asyncHandler');
const AppError = require('../utils/AppError');

const DEFAULT_PAGE_SIZE = 12;
const MAX_PAGE_SIZE     = 50;

// Helper: fetch all relations for a single project in parallel
const fetchProjectRelations = async (projectId) => {
  const [tags, concepts, steps, snippets, challenges] = await Promise.all([
    query('SELECT tag FROM project_tags WHERE project_id = $1 ORDER BY id', [projectId]),
    query('SELECT concept FROM project_concepts WHERE project_id = $1 ORDER BY id', [projectId]),
    query('SELECT id, step_order, title, description FROM project_steps WHERE project_id = $1 ORDER BY step_order', [projectId]),
    query('SELECT filename, language, code, order_idx FROM project_code_snippets WHERE project_id = $1 ORDER BY order_idx', [projectId]),
    query('SELECT title, description FROM project_challenges WHERE project_id = $1 ORDER BY id', [projectId]),
  ]);
  return {
    tags:       tags.rows.map(r => r.tag),
    concepts:   concepts.rows.map(r => r.concept),
    guide:      steps.rows.map(s => ({ id: s.id, t: s.title, d: s.description })),
    code:       snippets.rows.map(s => ({ file: s.filename, lang: s.language, code: s.code })),
    challenges: challenges.rows.map(c => ({ t: c.title, d: c.description })),
  };
};

// Helper: replace all relations for a project inside an open transaction.
const replaceProjectRelations = async (client, projectId, { tags, concepts, guide, code, challenges }) => {
  await Promise.all([
    client.query('DELETE FROM project_tags          WHERE project_id = $1', [projectId]),
    client.query('DELETE FROM project_concepts     WHERE project_id = $1', [projectId]),
    client.query('DELETE FROM project_steps        WHERE project_id = $1', [projectId]),
    client.query('DELETE FROM project_code_snippets WHERE project_id = $1', [projectId]),
    client.query('DELETE FROM project_challenges   WHERE project_id = $1', [projectId]),
  ]);

  if (tags.length) {
    await client.query(
      `INSERT INTO project_tags (project_id, tag)
       SELECT $1, UNNEST($2::text[])`,
      [projectId, tags]
    );
  }
  if (concepts.length) {
    await client.query(
      `INSERT INTO project_concepts (project_id, concept)
       SELECT $1, UNNEST($2::text[])`,
      [projectId, concepts]
    );
  }
  for (let i = 0; i < guide.length; i++) {
    await client.query(
      'INSERT INTO project_steps (project_id, step_order, title, description) VALUES ($1, $2, $3, $4)',
      [projectId, i + 1, guide[i].t, guide[i].d]
    );
  }
  for (let i = 0; i < code.length; i++) {
    await client.query(
      'INSERT INTO project_code_snippets (project_id, filename, language, code, order_idx) VALUES ($1, $2, $3, $4, $5)',
      [projectId, code[i].file, code[i].lang, code[i].code, i]
    );
  }
  for (const ch of challenges) {
    await client.query(
      'INSERT INTO project_challenges (project_id, title, description) VALUES ($1, $2, $3)',
      [projectId, ch.t, ch.d]
    );
  }
};

// GET /api/projects
const getProjects = asyncHandler(async (req, res) => {
  const { difficulty, language, category, featured, search, sort = 'newest' } = req.query;

  const page  = Math.max(1, parseInt(req.query.page)  || 1);
  const limit = Math.min(MAX_PAGE_SIZE, Math.max(1, parseInt(req.query.limit) || DEFAULT_PAGE_SIZE));

  const conditions = [];
  const values     = [];
  let   idx        = 1;

  const arrayify = (v) => Array.isArray(v) ? v : v.split(',');
  if (difficulty)       { conditions.push(`p.difficulty = ANY($${idx++}::text[])`); values.push(arrayify(difficulty)); }
  if (language)         { conditions.push(`p.language   = ANY($${idx++}::text[])`); values.push(arrayify(language)); }
  if (category)         { conditions.push(`p.category   = ANY($${idx++}::text[])`); values.push(arrayify(category)); }
  if (featured === 'true') conditions.push(`p.is_featured = TRUE`);
  if (search) {
    conditions.push(`(p.title ILIKE $${idx} OR p.description ILIKE $${idx})`);
    values.push(`%${search}%`); idx++;
  }

  const where   = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const orderBy = sort === 'popular' ? 'p.likes DESC' : 'p.created_at DESC';
  const offset  = (page - 1) * limit;

  const countRes = await query(`SELECT COUNT(*) FROM projects p ${where}`, values);
  const total    = parseInt(countRes.rows[0].count);

  values.push(limit, offset);
  const dataRes = await query(
    `SELECT p.id, p.title, p.description AS desc, p.icon, p.image_url,
            p.difficulty, p.language, p.category, p.time_est AS time,
            p.prereqs, p.is_featured AS featured, p.likes, p.created_at,
            p.author_id, u.name AS author_name,
            (SELECT COUNT(*)::int FROM project_enrollments WHERE project_id = p.id) AS enrolled_count,
            COALESCE(
              (SELECT ARRAY_AGG(t.tag ORDER BY t.id) FROM project_tags t WHERE t.project_id = p.id),
              '{}'::text[]
            ) AS tags
     FROM projects p
     LEFT JOIN users u ON u.id = p.author_id
     ${where}
     ORDER BY ${orderBy}
     LIMIT $${idx} OFFSET $${idx + 1}`,
    values
  );

  res.json({
    projects:   dataRes.rows,
    total,
    page,
    totalPages: Math.ceil(total / limit),
  });
});

// GET /api/projects/:id
const getProjectById = asyncHandler(async (req, res) => {
  const id = req.params.id;
  const result = await query(
    `SELECT p.id, p.title, p.description AS desc, p.build_desc AS build, p.icon, p.image_url,
            p.difficulty, p.language, p.category, p.time_est AS time,
            p.prereqs, p.is_featured AS featured, p.likes, p.created_at,
            p.author_id, u.name AS author_name,
            (SELECT COUNT(*)::int FROM project_enrollments WHERE project_id = p.id) AS enrolled_count
     FROM projects p
     LEFT JOIN users u ON u.id = p.author_id
     WHERE p.id = $1`,
    [id]
  );
  if (!result.rows.length) throw AppError.notFound('Projeto não encontrado.');
  const project   = result.rows[0];
  const relations = await fetchProjectRelations(project.id);

  // Per-user flags (only present when authenticated via optionalAuth)
  let userFlags = { liked_by_me: false, saved_by_me: false, enrolled_by_me: false };
  if (req.user) {
    const flagsRes = await query(
      `SELECT
         EXISTS(SELECT 1 FROM project_likes       WHERE user_id = $1 AND project_id = $2) AS liked,
         EXISTS(SELECT 1 FROM saved_projects      WHERE user_id = $1 AND project_id = $2) AS saved,
         EXISTS(SELECT 1 FROM project_enrollments WHERE user_id = $1 AND project_id = $2) AS enrolled`,
      [req.user.id, project.id]
    );
    const r = flagsRes.rows[0];
    userFlags = { liked_by_me: r.liked, saved_by_me: r.saved, enrolled_by_me: r.enrolled };
  }

  res.json({ ...project, ...relations, ...userFlags });
});

// POST /api/projects — admin
const createProject = asyncHandler(async (req, res) => {
  const {
    title, description, build_desc, icon, difficulty,
    language, category, time_est, prereqs, is_featured,
    tags = [], concepts = [], guide = [], code = [], challenges = [],
  } = req.body;

  const image_url = req.file ? `/uploads/${req.file.filename}` : null;

  const client = await getClient();
  try {
    await client.query('BEGIN');

    const projRes = await client.query(
      `INSERT INTO projects
         (title, description, build_desc, icon, image_url, difficulty, language,
          category, time_est, prereqs, is_featured, author_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
       RETURNING *`,
      [title, description, build_desc, icon || '📁', image_url,
       difficulty, language, category, time_est, prereqs,
       is_featured || false, req.user.id]
    );
    const proj = projRes.rows[0];

    await replaceProjectRelations(client, proj.id, { tags, concepts, guide, code, challenges });

    await client.query('COMMIT');
    res.status(201).json({ message: 'Projeto criado!', project: proj });
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
});

// PUT /api/projects/:id — admin
const updateProject = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const {
    title, description, build_desc, icon, difficulty,
    language, category, time_est, prereqs, is_featured,
    tags = [], concepts = [], guide = [], code = [], challenges = [],
  } = req.body;

  const fields = { title, description, build_desc, icon, difficulty, language, category, time_est, prereqs, is_featured };
  if (req.file) fields.image_url = `/uploads/${req.file.filename}`;

  const setClause = Object.keys(fields).map((k, i) => `${k} = $${i + 1}`).join(', ');
  const vals      = [...Object.values(fields), id];

  const client = await getClient();
  try {
    await client.query('BEGIN');

    const projRes = await client.query(
      `UPDATE projects SET ${setClause} WHERE id = $${vals.length} RETURNING *`,
      vals
    );
    if (!projRes.rows.length) {
      await client.query('ROLLBACK');
      throw AppError.notFound('Projeto não encontrado.');
    }

    await replaceProjectRelations(client, id, { tags, concepts, guide, code, challenges });

    await client.query('COMMIT');
    res.json({ message: 'Projeto atualizado!', project: projRes.rows[0] });
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
});

// DELETE /api/projects/:id — admin
const deleteProject = asyncHandler(async (req, res) => {
  const result = await query('DELETE FROM projects WHERE id = $1 RETURNING id', [req.params.id]);
  if (!result.rows.length) throw AppError.notFound('Projeto não encontrado.');
  res.json({ message: 'Projeto excluído.', id: result.rows[0].id });
});

// POST /api/projects/:id/like — atomic toggle via transaction
const toggleLike = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const userId = req.user.id;

  const client = await getClient();
  try {
    await client.query('BEGIN');

    // Try to insert; if it already exists, delete it instead.
    const ins = await client.query(
      `INSERT INTO project_likes (user_id, project_id)
       VALUES ($1, $2)
       ON CONFLICT (user_id, project_id) DO NOTHING
       RETURNING id`,
      [userId, id]
    );

    let liked;
    if (ins.rows.length) {
      await client.query('UPDATE projects SET likes = likes + 1 WHERE id = $1', [id]);
      liked = true;
    } else {
      await client.query('DELETE FROM project_likes WHERE user_id = $1 AND project_id = $2', [userId, id]);
      await client.query('UPDATE projects SET likes = GREATEST(likes - 1, 0) WHERE id = $1', [id]);
      liked = false;
    }

    const countRes = await client.query('SELECT likes FROM projects WHERE id = $1', [id]);
    await client.query('COMMIT');
    res.json({ liked, likes: countRes.rows[0]?.likes ?? 0 });
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
});

// POST /api/projects/:id/save
const toggleSave = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const userId = req.user.id;

  const ins = await query(
    `INSERT INTO saved_projects (user_id, project_id)
     VALUES ($1, $2)
     ON CONFLICT (user_id, project_id) DO NOTHING
     RETURNING id`,
    [userId, id]
  );
  if (ins.rows.length) return res.json({ saved: true });

  await query('DELETE FROM saved_projects WHERE user_id = $1 AND project_id = $2', [userId, id]);
  res.json({ saved: false });
});

// PATCH /api/projects/:id/author — admin assigns or clears author
const updateProjectAuthor = asyncHandler(async (req, res) => {
  const projectId = parseInt(req.params.id);
  const { author_id: rawAuthorId } = req.body;

  let authorId = null;
  if (rawAuthorId !== null && rawAuthorId !== undefined && rawAuthorId !== '') {
    authorId = parseInt(rawAuthorId);
    if (!Number.isFinite(authorId)) {
      throw AppError.badRequest('author_id inválido.');
    }
    const teacher = await query(
      `SELECT id FROM users WHERE id = $1 AND role = 'teacher' AND is_active = TRUE`,
      [authorId]
    );
    if (!teacher.rows.length) {
      throw AppError.badRequest('author_id deve ser um professor ativo (ou null para remover).');
    }
  }

  const result = await query(
    `UPDATE projects SET author_id = $1 WHERE id = $2
     RETURNING id, title, author_id`,
    [authorId, projectId]
  );
  if (!result.rows.length) throw AppError.notFound('Projeto não encontrado.');

  res.json({
    message: authorId ? 'Autor atribuído.' : 'Autor removido.',
    project: result.rows[0],
  });
});

// GET /api/projects/saved
const getSavedProjects = asyncHandler(async (req, res) => {
  const result = await query(
    `SELECT p.id, p.title, p.description AS desc, p.icon, p.image_url,
            p.difficulty, p.language, p.category, p.time_est AS time, p.likes
     FROM projects p
     JOIN saved_projects s ON s.project_id = p.id
     WHERE s.user_id = $1
     ORDER BY s.saved_at DESC`,
    [req.user.id]
  );
  res.json({ projects: result.rows });
});

// POST /api/projects/:id/enroll — student enrolls (only if project has an author)
const enrollProject = asyncHandler(async (req, res) => {
  if (req.user.role !== 'student') {
    throw AppError.forbidden('Apenas estudantes podem se inscrever em projetos.', 'NOT_STUDENT');
  }
  const projectId = parseInt(req.params.id);

  const projRes = await query('SELECT id, author_id, title FROM projects WHERE id = $1', [projectId]);
  if (!projRes.rows.length) throw AppError.notFound('Projeto não encontrado.');
  if (!projRes.rows[0].author_id) {
    throw AppError.forbidden(
      'Este projeto ainda não possui um professor responsável. Inscrições estão indisponíveis.',
      'NO_AUTHOR'
    );
  }

  await query(
    `INSERT INTO project_enrollments (user_id, project_id)
     VALUES ($1, $2)
     ON CONFLICT (user_id, project_id) DO NOTHING`,
    [req.user.id, projectId]
  );
  res.status(201).json({ enrolled: true });
});

// DELETE /api/projects/:id/enroll — student leaves the project
const unenrollProject = asyncHandler(async (req, res) => {
  const projectId = parseInt(req.params.id);
  await query(
    'DELETE FROM project_enrollments WHERE user_id = $1 AND project_id = $2',
    [req.user.id, projectId]
  );
  res.json({ enrolled: false });
});

// GET /api/projects/:id/enrollments — visible to admin or to the project's author
const getProjectEnrollments = asyncHandler(async (req, res) => {
  const projectId = parseInt(req.params.id);
  const projRes = await query('SELECT author_id FROM projects WHERE id = $1', [projectId]);
  if (!projRes.rows.length) throw AppError.notFound('Projeto não encontrado.');

  const isAdmin  = req.user.role === 'admin';
  const isAuthor = req.user.role === 'teacher' && projRes.rows[0].author_id === req.user.id;
  if (!isAdmin && !isAuthor) {
    throw AppError.forbidden('Acesso restrito ao autor ou ao admin.', 'NOT_OWNER');
  }

  const result = await query(
    `SELECT u.id, u.name, u.email, u.avatar_url, u.is_active, e.enrolled_at,
            COALESCE((
              SELECT COUNT(*)::int FROM project_submissions
              WHERE user_id = u.id AND project_id = $1
            ), 0) AS total_submissions,
            COALESCE((
              SELECT COUNT(*)::int FROM project_submissions
              WHERE user_id = u.id AND project_id = $1 AND status='approved'
            ), 0) AS approved_submissions
     FROM project_enrollments e
     JOIN users u ON u.id = e.user_id
     WHERE e.project_id = $1
     ORDER BY e.enrolled_at DESC`,
    [projectId]
  );
  res.json({ enrollments: result.rows });
});

module.exports = {
  getProjects, getProjectById,
  createProject, updateProject, deleteProject,
  toggleLike, toggleSave, getSavedProjects,
  updateProjectAuthor,
  enrollProject, unenrollProject, getProjectEnrollments,
};
