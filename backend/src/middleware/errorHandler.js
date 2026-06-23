const AppError = require('../utils/AppError');
const logger   = require('../utils/logger');

const notFoundHandler = (_req, res) => {
  res.status(404).json({ error: 'Rota não encontrada.' });
};

const errorHandler = (err, req, _res, next) => {
  if (_res.headersSent) return next(err);

  // Multer file size
  if (err.code === 'LIMIT_FILE_SIZE') {
    return _res.status(413).json({ error: 'Arquivo muito grande. Máximo 5MB.' });
  }
  // Multer rejection from our fileFilter
  if (err.message && err.message.startsWith('Tipo de arquivo')) {
    return _res.status(415).json({ error: err.message });
  }

  if (err instanceof AppError) {
    return _res.status(err.statusCode).json({
      error: err.message,
      ...(err.code ? { code: err.code } : {}),
    });
  }

  // JWT (defensive — middleware/auth normally handles these)
  if (err.name === 'TokenExpiredError') return _res.status(401).json({ error: 'Token expirado.' });
  if (err.name === 'JsonWebTokenError') return _res.status(401).json({ error: 'Token inválido.' });

  logger.error('Unhandled error', {
    method: req.method,
    url: req.originalUrl,
    message: err.message,
    stack: err.stack,
  });
  _res.status(500).json({ error: 'Erro interno no servidor.' });
};

module.exports = { errorHandler, notFoundHandler };
