const express = require('express');
const cors    = require('cors');
const helmet  = require('helmet');
const path    = require('path');

const { pool } = require('./config/database');
const { errorHandler, notFoundHandler } = require('./middleware/errorHandler');
const logger = require('./utils/logger');

const app = express();

app.disable('x-powered-by');
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: process.env.CORS_ORIGIN || true, credentials: true }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Lightweight request logger (skip uploads to keep logs clean)
app.use((req, _res, next) => {
  if (!req.url.startsWith('/uploads')) {
    logger.info(`${req.method} ${req.originalUrl}`);
  }
  next();
});

// Static uploads
const uploadsDir = path.join(__dirname, '..', process.env.UPLOAD_DIR || 'uploads');
app.use('/uploads', express.static(uploadsDir));

// API routes
app.use('/api/auth',              require('./routes/auth'));
app.use('/api/projects',          require('./routes/projects'));
app.use('/api/users',             require('./routes/users'));
app.use('/api/admin/submissions', require('./routes/adminSubmissions'));
app.use('/api/admin/stats',       require('./routes/adminStats'));
app.use('/api/teacher',           require('./routes/teacher'));
app.use('/api/student',           require('./routes/student'));

// Health check
app.get('/api/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({
      status: 'ok',
      database: 'connected',
      timestamp: new Date().toISOString(),
      version: '1.0.0',
    });
  } catch (err) {
    res.status(503).json({ status: 'error', database: 'disconnected', error: err.message });
  }
});

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
