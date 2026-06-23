require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });

const bcrypt = require('bcryptjs');
const { pool, query } = require('../config/database');

const email    = (process.env.ADMIN_EMAIL    || 'admin@codelab.edu').toLowerCase();
const password =  process.env.ADMIN_PASSWORD || 'admin12345';
const name     =  process.env.ADMIN_NAME     || 'Admin';

async function main() {
  if (password.length < 6) {
    console.error('ADMIN_PASSWORD must be at least 6 characters.');
    process.exit(1);
  }

  const existing = await query('SELECT id, role FROM users WHERE email = $1', [email]);

  if (existing.rows.length) {
    const { id, role } = existing.rows[0];
    if (role === 'admin') {
      console.log(`Admin already exists: ${email} (id=${id}).`);
    } else {
      await query('UPDATE users SET role = $1, is_active = TRUE WHERE id = $2', ['admin', id]);
      console.log(`Promoted user ${email} (id=${id}) to admin.`);
    }
  } else {
    const hash = await bcrypt.hash(password, 12);
    const res = await query(
      `INSERT INTO users (name, email, password, role)
       VALUES ($1, $2, $3, 'admin')
       RETURNING id`,
      [name, email, hash]
    );
    console.log(`Created admin ${email} (id=${res.rows[0].id}).`);
    if (!process.env.ADMIN_PASSWORD) {
      console.log('WARNING: used default password "admin12345". Set ADMIN_PASSWORD in .env to override.');
    }
  }
}

main()
  .catch((err) => { console.error('Seed failed:', err.message); process.exit(1); })
  .finally(() => pool.end());
