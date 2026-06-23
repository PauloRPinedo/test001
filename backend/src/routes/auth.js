const router  = require('express').Router();
const { body } = require('express-validator');
const { requireAuth } = require('../middleware/auth');
const { upload } = require('../middleware/upload');
const validate = require('../middleware/validate');
const {
  register, login, getMe, updateMe, updateAvatar, forgotPassword, resetPassword,
} = require('../controllers/authController');

const strongPassword = (v) =>
  typeof v === 'string' && v.length >= 8 &&
  /[A-Z]/.test(v) && /[a-z]/.test(v) && /[0-9]/.test(v) && /[^A-Za-z0-9]/.test(v);

const registerRules = [
  body('name').trim().notEmpty().withMessage('Nome é obrigatório.').isLength({ max: 120 }),
  body('email').isEmail().withMessage('E-mail inválido.').normalizeEmail(),
  body('password').custom((v) => {
    if (!strongPassword(v)) {
      throw new Error('A senha precisa ter 8+ caracteres, com maiúscula, minúscula, número e símbolo.');
    }
    return true;
  }),
  body('role').optional().isIn(['student', 'teacher', 'admin']).withMessage('Role inválida.'),
  body('invitation_code').optional().isString().isLength({ max: 120 }),
];

const loginRules = [
  body('email').isEmail().withMessage('E-mail inválido.').normalizeEmail(),
  body('password').notEmpty().withMessage('Senha é obrigatória.'),
];

const updateRules = [
  body('name').optional().trim().notEmpty().isLength({ max: 120 }),
  body('password').optional().custom((v) => {
    if (!strongPassword(v)) {
      throw new Error('Nova senha precisa ter 8+ caracteres, com maiúscula, minúscula, número e símbolo.');
    }
    return true;
  }),
];

const forgotRules = [
  body('email').isEmail().withMessage('E-mail inválido.').normalizeEmail(),
];

const resetRules = [
  body('token').isString().isLength({ min: 32, max: 128 }).withMessage('Token inválido.'),
  body('password').custom((v) => {
    if (!strongPassword(v)) throw new Error('A senha precisa atender todos os critérios.');
    return true;
  }),
];

// Public
router.post('/register',         registerRules, validate, register);
router.post('/login',            loginRules,    validate, login);
router.post('/forgot-password',  forgotRules,   validate, forgotPassword);
router.post('/reset-password',   resetRules,    validate, resetPassword);

// Authenticated
router.get('/me',           requireAuth, getMe);
router.patch('/me',         requireAuth, updateRules, validate, updateMe);
router.post('/me/avatar',   requireAuth, upload.single('avatar'), updateAvatar);

module.exports = router;
