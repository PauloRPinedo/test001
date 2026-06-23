require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });

const bcrypt = require('bcryptjs');
const { pool, query } = require('../config/database');

const TEST_USERS = [
  {
    name:     'Aluna Teste',
    email:    'aluna.teste@codelab.edu',
    password: 'Estudante#1',
    role:     'student',
  },
  {
    name:     'Professor Teste',
    email:    'prof.teste@codelab.edu',
    password: 'Professor#1',
    role:     'teacher',
  },
];

async function upsert(user) {
  const email = user.email.toLowerCase();
  const existing = await query('SELECT id, role FROM users WHERE email = $1', [email]);
  if (existing.rows.length) {
    const id = existing.rows[0].id;
    const hash = await bcrypt.hash(user.password, 12);
    await query(
      'UPDATE users SET name = $1, role = $2, password = $3, is_active = TRUE WHERE id = $4',
      [user.name, user.role, hash, id]
    );
    return { id, status: 'updated' };
  }
  const hash = await bcrypt.hash(user.password, 12);
  const res = await query(
    `INSERT INTO users (name, email, password, role)
     VALUES ($1, $2, $3, $4)
     RETURNING id`,
    [user.name, email, hash, user.role]
  );
  return { id: res.rows[0].id, status: 'created' };
}

async function main() {
  console.log('Seeding test users...\n');
  for (const u of TEST_USERS) {
    const r = await upsert(u);
    console.log(`  [${r.status}] ${u.role.padEnd(7)} ${u.email}  (id=${r.id})`);
    console.log(`             password: ${u.password}`);
  }
  console.log('\nDone. Use these credentials at /pages/login.html.');
}

main()
  .catch((err) => { console.error('Seed failed:', err.message); process.exit(1); })
  .finally(() => pool.end());
