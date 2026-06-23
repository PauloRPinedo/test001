// src/config/database.js
const { Pool } = require('pg');

// Peer auth (sem senha): conecta via socket UNIX
// TCP auth (com senha): usa host/port normais
const useSocket = !process.env.DB_PASSWORD;

const poolConfig = useSocket
  ? {
      // Socket UNIX — peer auth sem senha
      host:     `/var/run/postgresql`,
      database: process.env.DB_NAME || 'codelab_db',
      user:     process.env.DB_USER || 'red',
      port:     parseInt(process.env.DB_PORT || '5432'),
    }
  : {
      host:     process.env.DB_HOST || 'localhost',
      port:     parseInt(process.env.DB_PORT || '5432'),
      database: process.env.DB_NAME || 'codelab_db',
      user:     process.env.DB_USER || 'red',
      password: process.env.DB_PASSWORD,
    };

const pool = new Pool({
  ...poolConfig,
  max:               10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 4000,
});

pool.on('error', (err) => {
  console.error('❌ PostgreSQL pool error:', err.message);
});

/**
 * Helper: roda uma query parametrizada e retorna as linhas.
 * @param {string} text  - SQL query
 * @param {Array}  params - parâmetros
 */
const query = (text, params) => pool.query(text, params);

/**
 * Helper: pega uma conexão do pool (útil para transações).
 */
const getClient = () => pool.connect();

module.exports = { pool, query, getClient };
