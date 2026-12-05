import express from 'express';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { pool } from './db.js';
import { validateDetails, validPassword, validRating, validId } from './validation.js';
import { hashPassword, verifyPassword } from './password.js';
import { asyncRoute, requireAuth, requireRole, createSession, endSession } from './auth.js';

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '16kb' }));
app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  if (['POST', 'PUT', 'PATCH'].includes(req.method) && !req.is('application/json')) {
    return res.status(415).json({ message: 'Send application/json.' });
  }
  next();
});
const route = asyncRoute;
const admin = [requireAuth, requireRole('admin')];
const customer = [requireAuth, requireRole('user')];
const owner = [requireAuth, requireRole('owner')];
const publicFields = 'id, name, email, address, role';

async function addUser(body, role) {
  const { name, email, address, errors } = validateDetails(body);
  if (errors.length) return { errors };
  const result = await pool.query(`INSERT INTO users (name,email,password_hash,address,role)
    VALUES ($1,$2,$3,$4,$5) RETURNING ${publicFields}`,
    [name, email, await hashPassword(body.password), address, role]);
  return { user: result.rows[0] };
}

app.post('/api/auth/signup', route(async (req, res) => {
  const result = await addUser(req.body || {}, 'user'); // Public signups cannot choose a role.
  if (result.errors) return res.status(400).json({ message: result.errors.join(' ') });
  res.status(201).json({ message: 'Account created. You can log in now.' });
}));
app.post('/api/auth/login', route(async (req, res) => {
  const { email, password } = req.body || {};
  if (typeof email !== 'string' || typeof password !== 'string') return res.status(400).json({ message: 'Email and password are required.' });
  const result = await pool.query('SELECT * FROM users WHERE email = $1', [email.trim().toLowerCase()]);
  const user = result.rows[0];
  if (!user || !(await verifyPassword(password, user.password_hash))) {
    return res.status(401).json({ message: 'Incorrect email or password.' });
  }
  await createSession(req, res, user.id);
  const { id, name, address, role } = user;
  res.json({ id, name, email: user.email, address, role });
}));
app.get('/api/auth/me', requireAuth, (req, res) => res.json(req.user));
app.post('/api/auth/logout', route(async (req, res) => {
  await endSession(req, res);
  res.json({ message: 'Logged out.' });
}));
app.put('/api/auth/password', requireAuth, route(async (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  if (!validPassword(newPassword)) return res.status(400).json({ message: 'New password must be 8–16 characters with an uppercase letter and a special character.' });
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await client.query('SELECT password_hash FROM users WHERE id=$1 FOR UPDATE', [req.user.id]);
    if (!(await verifyPassword(currentPassword, result.rows[0]?.password_hash))) {
      await client.query('ROLLBACK');
      return res.status(400).json({ message: 'Current password is incorrect.' });
    }
    await client.query('UPDATE users SET password_hash=$1 WHERE id=$2', [await hashPassword(newPassword), req.user.id]);
    await client.query('DELETE FROM sessions WHERE user_id=$1 AND token_hash<>$2', [req.user.id, req.sessionHash]);
    await client.query('COMMIT');
    res.json({ message: 'Password updated.' });
  } catch (error) { await client.query('ROLLBACK'); throw error; }
  finally { client.release(); }
}));

app.get('/api/admin/dashboard', ...admin, route(async (req, res) => {
  const result = await pool.query(`SELECT (SELECT COUNT(*)::int FROM users) AS users,
    (SELECT COUNT(*)::int FROM stores) AS stores, (SELECT COUNT(*)::int FROM ratings) AS ratings`);
  res.json(result.rows[0]);
}));
app.get('/api/admin/users', ...admin, route(async (req, res) => {
  const result = await pool.query(`SELECT u.id,u.name,u.email,u.address,u.role,
    CASE WHEN u.role='owner' THEN (SELECT ROUND(AVG(r.score),2)::float FROM stores s
      LEFT JOIN ratings r ON r.store_id=s.id WHERE s.owner_id=u.id) END AS rating
    FROM users u ORDER BY u.name`);
  res.json(result.rows);
}));
app.post('/api/admin/users', ...admin, route(async (req, res) => {
  const body = req.body || {};
  if (!['admin','user','owner'].includes(body.role)) return res.status(400).json({ message: 'Select a valid role.' });
  const result = await addUser(body, body.role);
  if (result.errors) return res.status(400).json({ message: result.errors.join(' ') });
  res.status(201).json(result.user);
}));
app.get('/api/admin/stores', ...admin, route(async (req, res) => {
  const result = await pool.query(`SELECT s.id,s.name,s.email,s.address,s.owner_id,u.name AS owner_name,
    ROUND(AVG(r.score),2)::float AS rating FROM stores s
    LEFT JOIN users u ON u.id=s.owner_id LEFT JOIN ratings r ON r.store_id=s.id
    GROUP BY s.id,u.name ORDER BY s.name`);
  res.json(result.rows);
}));
app.post('/api/admin/stores', ...admin, route(async (req, res) => {
  const body = req.body || {};
  const { name,email,address,errors } = validateDetails(body, false);
  if (errors.length) return res.status(400).json({ message: errors.join(' ') });
  const ownerId = body.owner_id ?? null;
  if (ownerId !== null) {
    if (!validId(ownerId)) return res.status(400).json({ message: 'Invalid owner.' });
    const result = await pool.query("SELECT id FROM users WHERE id=$1 AND role='owner'", [ownerId]);
    if (!result.rows.length) return res.status(400).json({ message: 'Select a store owner account.' });
  }
  const result = await pool.query('INSERT INTO stores (name,email,address,owner_id) VALUES ($1,$2,$3,$4) RETURNING id', [name,email,address,ownerId]);
  res.status(201).json(result.rows[0]);
}));
// An owner may be assigned to an existing store as well as a new store.
app.put('/api/admin/stores/:id/owner', ...admin, route(async (req, res) => {
  const id = Number(req.params.id);
  const ownerId = req.body?.owner_id ?? null;
  if (!validId(id)) return res.status(400).json({ message: 'Invalid store ID.' });
  if (ownerId !== null) {
    if (!validId(ownerId)) return res.status(400).json({ message: 'Invalid owner.' });
    const result = await pool.query("SELECT id FROM users WHERE id=$1 AND role='owner'", [ownerId]);
    if (!result.rows.length) return res.status(400).json({ message: 'Select a store owner account.' });
  }
  const result = await pool.query('UPDATE stores SET owner_id=$1 WHERE id=$2 RETURNING id', [ownerId,id]);
  if (!result.rowCount) return res.status(404).json({ message: 'Store not found.' });
  res.json({ message: 'Store owner updated.' });
}));

app.get('/api/stores', ...customer, route(async (req, res) => {
  const result = await pool.query(`SELECT s.id,s.name,s.address,ROUND(AVG(r.score),2)::float AS rating,
    MAX(r.score) FILTER (WHERE r.user_id=$1) AS my_rating
    FROM stores s LEFT JOIN ratings r ON r.store_id=s.id GROUP BY s.id ORDER BY s.name`, [req.user.id]);
  res.json(result.rows);
}));
app.put('/api/stores/:id/rating', ...customer, route(async (req, res) => {
  const id = Number(req.params.id);
  const score = req.body?.score;
  if (!validId(id) || !validRating(score)) return res.status(400).json({ message: 'Rating must be a whole number between 1 and 5.' });
  const result = await pool.query('SELECT id FROM stores WHERE id=$1', [id]);
  if (!result.rows.length) return res.status(404).json({ message: 'Store not found.' });
  await pool.query(`INSERT INTO ratings (user_id,store_id,score) VALUES ($1,$2,$3)
    ON CONFLICT (user_id,store_id) DO UPDATE SET score=EXCLUDED.score,updated_at=NOW()`, [req.user.id,id,score]);
  res.json({ message: 'Rating saved.' });
}));

app.get('/api/owner/dashboard', ...owner, route(async (req, res) => {
  const result = await pool.query(`SELECT s.id,s.name,s.address,ROUND(AVG(r.score),2)::float AS rating,
    COUNT(r.score)::int AS count FROM stores s LEFT JOIN ratings r ON r.store_id=s.id
    WHERE s.owner_id=$1 GROUP BY s.id`, [req.user.id]);
  const store = result.rows[0] || null;
  const ratings = store ? (await pool.query(`SELECT u.id,u.name,u.email,u.address,r.score,r.updated_at
    FROM ratings r JOIN users u ON u.id=r.user_id WHERE r.store_id=$1 ORDER BY u.name`, [store.id])).rows : [];
  res.json({ store, ratings });
}));

app.use('/api', (req, res) => res.status(404).json({ message: 'Endpoint not found.' }));
const dist = fileURLToPath(new URL('../../frontend/dist/', import.meta.url));
if (existsSync(dist + 'index.html')) {
  app.use(express.static(dist));
  app.get('*', (req, res) => res.sendFile(dist + 'index.html'));
}
app.use((error, req, res, next) => {
  if (error.code === '23505') return res.status(409).json({ message: 'Email already exists or this owner already has a store.' });
  if (error.status === 400 || error.status === 413) return res.status(error.status).json({ message: 'Invalid or oversized request.' });
  console.error(error);
  res.status(500).json({ message: 'Something went wrong. Please try again.' });
});
const port = process.env.PORT || 5000;
app.listen(port, () => console.log(`Server running at http://localhost:${port}`));
