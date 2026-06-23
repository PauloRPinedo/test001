const router  = require('express').Router();
const { body } = require('express-validator');
const { requireAuth, requireRole, requireAdmin, optionalAuth } = require('../middleware/auth');
const { upload } = require('../middleware/upload');
const validate = require('../middleware/validate');
const {
  getProjects, getProjectById,
  createProject, updateProject, deleteProject,
  toggleLike, toggleSave, getSavedProjects,
  updateProjectAuthor,
  enrollProject, unenrollProject, getProjectEnrollments,
} = require('../controllers/projectsController');

const projectRules = [
  body('title').trim().notEmpty().withMessage('Título obrigatório.').isLength({ max: 200 }),
  body('description').notEmpty().withMessage('Descrição obrigatória.'),
  body('difficulty').isIn(['beginner', 'intermediate', 'advanced']).withMessage('Dificuldade inválida.'),
  body('language').notEmpty().withMessage('Linguagem obrigatória.'),
  body('category').notEmpty().withMessage('Categoria obrigatória.'),
];

// Public + soft-auth
router.get('/',      optionalAuth, getProjects);
router.get('/saved', requireAuth,  getSavedProjects);   // must come before /:id
router.get('/:id',   optionalAuth, getProjectById);

// Nested student submissions
router.use('/:id/submissions', require('./submissions'));

// Student actions
router.post('/:id/like',     requireAuth, toggleLike);
router.post('/:id/save',     requireAuth, toggleSave);
router.post('/:id/enroll',   requireAuth, enrollProject);
router.delete('/:id/enroll', requireAuth, unenrollProject);

// Enrollment listing — admin (any project) or teacher (only owned)
router.get('/:id/enrollments', requireAuth, requireRole('admin', 'teacher'), getProjectEnrollments);

// Project CRUD: admin (manages everything) or teacher (publishes content)
const canManageProjects = requireRole('admin', 'teacher');
router.post(
  '/',
  requireAuth, canManageProjects,
  upload.single('image'),
  projectRules, validate,
  createProject
);
router.put(
  '/:id',
  requireAuth, canManageProjects,
  upload.single('image'),
  projectRules, validate,
  updateProject
);
router.delete('/:id', requireAuth, canManageProjects, deleteProject);

// Admin-only: assign or clear a project's author (teacher)
router.patch('/:id/author', requireAuth, requireAdmin, updateProjectAuthor);

module.exports = router;
