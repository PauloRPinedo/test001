// src/config/migrate.js
// Executa o schema.sql no banco de dados
require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });

const { pool }  = require('./database');
const fs        = require('fs');
const path      = require('path');

async function migrate() {
  const sql = fs.readFileSync(path.join(__dirname, '../../db/schema.sql'), 'utf-8');
  console.log('🔄 Executando migração...');
  try {
    await pool.query(sql);
    console.log('✅ Schema aplicado com sucesso!');
  } catch (err) {
    console.error('❌ Erro na migração:', err.message);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

migrate();
