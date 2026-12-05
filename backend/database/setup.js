import { readFile } from 'node:fs/promises';
import { pool } from '../src/db.js';
import { hashPassword } from '../src/password.js';

// Demo records make it possible to check each role immediately after setup.
const demoUsers = [
  ['System Administrator Demo', 'admin@example.com', 'Ahmedabad, Gujarat', 'admin'],
  ['Normal Customer Demo User', 'user@example.com', 'Navrangpura, Ahmedabad', 'user'],
  ['Registered Store Owner Demo', 'owner@example.com', 'Bodakdev, Ahmedabad', 'owner']
];
let client;
try {
  client = await pool.connect();
  await client.query('BEGIN');
  await client.query(await readFile(new URL('./schema.sql', import.meta.url), 'utf8'));
  for (const [name, email, address, role] of demoUsers) {
    await client.query(`INSERT INTO users (name,email,password_hash,address,role)
      VALUES ($1,$2,$3,$4,$5) ON CONFLICT (email) DO NOTHING`,
      [name, email, await hashPassword('Demo@123'), address, role]);
  }
  const owner = (await client.query("SELECT id FROM users WHERE email = 'owner@example.com' AND role = 'owner'")).rows[0];
  await client.query(`INSERT INTO stores (name,email,address,owner_id) VALUES ($1,$2,$3,$4)
    ON CONFLICT (email) DO NOTHING`, ['Green Basket Grocery Store','green@example.com','Satellite, Ahmedabad',owner?.id ?? null]);
  await client.query(`INSERT INTO stores (name,email,address) VALUES ($1,$2,$3)
    ON CONFLICT (email) DO NOTHING`, ['City Corner Book Centre','books@example.com','CG Road, Ahmedabad']);
  await client.query(`INSERT INTO ratings (user_id,store_id,score)
    SELECT u.id,s.id,4 FROM users u CROSS JOIN stores s
    WHERE u.email = 'user@example.com' AND u.role = 'user' AND s.email = 'green@example.com'
    ON CONFLICT (user_id,store_id) DO NOTHING`);
  await client.query('COMMIT');
  console.log('Database ready. Demo password: Demo@123');
} catch (error) {
  if (client) await client.query('ROLLBACK');
  console.error(error.message);
  process.exitCode = 1;
} finally {
  client?.release();
  await pool.end();
}
