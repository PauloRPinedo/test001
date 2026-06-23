const jwt = require('jsonwebtoken');
const { query } = require('../config/database');
const asyncHandler = require('../utils/asyncHandler');
const AppError = require('../utils/AppError');

const extractToken = (req) => {
  const h = req.headers.authorization;
  if (!h || !h.startsWith('Bearer ')) return null;
  return h.slice('Bearer '.length).trim();
};

const verifyAndLoadUser = async (token) => {
  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch (err) {
    if (err.name === 'TokenExpiredError') throw AppError.unauthorized('Token expirado. Faça login novamente.', 'TOKEN_EXPIRED');
    throw AppError.unauthorized('Token inválido.', 'BAD_TOKEN');
  }
  const result = await query(
    'SELECT id, name, email, role, avatar_url FROM users WHERE id = $1 AND is_active = TRUE',
    [decoded.id]
  );
  if (!result.rows.length) throw AppError.unauthorized('Usuário não encontrado ou desativado.', 'USER_INACTIVE');
  return result.rows[0];
};

const requireAuth = asyncHandler(async (req, _res, next) => {
  const token = extractToken(req);
  if (!token) throw AppError.unauthorized('Token de autenticação não fornecido.', 'NO_TOKEN');
  req.user = await verifyAndLoadUser(token);
  next();
});

const requireAdmin = (req, _res, next) => {
  if (!req.user || req.user.role !== 'admin') {
    throw AppError.forbidden('Acesso restrito a administradores.', 'NOT_ADMIN');
  }
  next();
};

// Restrict an endpoint to one or more roles. Example: requireRole('admin', 'teacher')
const requireRole = (...allowed) => (req, _res, next) => {
  if (!req.user || !allowed.includes(req.user.role)) {
    throw AppError.forbidden(
      `Acesso restrito a: ${allowed.join(', ')}.`,
      'ROLE_NOT_ALLOWED'
    );
  }
  next();
};

const optionalAuth = asyncHandler(async (req, _res, next) => {
  const token = extractToken(req);
  if (!token) { req.user = null; return next(); }
  try {
    req.user = await verifyAndLoadUser(token);
  } catch {
    req.user = null;
  }
  next();
});

module.exports = { requireAuth, requireAdmin, requireRole, optionalAuth };
