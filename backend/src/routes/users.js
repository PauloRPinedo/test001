const router = require('express').Router();
const { requireAuth, requireAdmin } = require('../middleware/auth');
const {
  getUsers, getUserById, toggleUserStatus, updateUserRole,
  createUser, updateUser, deleteUser,
} = require('../controllers/usersController');

// All user-management endpoints require an admin.
router.use(requireAuth, requireAdmin);

router.get('/',              getUsers);
router.post('/',             createUser);
router.get('/:id',           getUserById);
router.patch('/:id',         updateUser);
router.patch('/:id/status',  toggleUserStatus);
router.patch('/:id/role',    updateUserRole);
router.delete('/:id',        deleteUser);

module.exports = router;
