import { randomBytes, createHash } from 'node:crypto';
import { pool } from './db.js';
const cookieName = 'store_session';
const duration = 8 * 60 * 60 * 1000;
const cookieOptions = { httpOnly: true, sameSite: 'strict', secure: process.env.COOKIE_SECURE === 'true', path: '/' };
const hash = (value) => createHash('sha256').update(value).digest('hex');

export function asyncRoute(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}

function tokenFrom(req) {
  const cookie = (req.headers.cookie || '').split(';').map((part) => part.trim())
    .find((part) => part.startsWith(`${cookieName}=`));
  const token = cookie?.slice(cookieName.length + 1);
  return token && /^[a-f0-9]{64}$/.test(token) ? token : null;
}

export async function createSession(req, res, userId) {
  const oldToken = tokenFrom(req);
  if (oldToken) await pool.query('DELETE FROM sessions WHERE token_hash = $1', [hash(oldToken)]);
  await pool.query('DELETE FROM sessions WHERE expires_at <= NOW()');
  const token = randomBytes(32).toString('hex');
  await pool.query('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1,$2,$3)',
    [hash(token), userId, new Date(Date.now() + duration)]);
  res.cookie(cookieName, token, { ...cookieOptions, maxAge: duration });
}

export async function endSession(req, res) {
  const token = tokenFrom(req);
  if (token) await pool.query('DELETE FROM sessions WHERE token_hash = $1', [hash(token)]);
  res.clearCookie(cookieName, cookieOptions);
}

export const requireAuth = asyncRoute(async (req, res, next) => {
  const token = tokenFrom(req);
  if (!token) return res.status(401).json({ message: 'Please log in.' });
  const result = await pool.query(`SELECT u.id, u.name, u.email, u.address, u.role
    FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = $1 AND s.expires_at > NOW()`, [hash(token)]);
  if (!result.rows.length) return res.status(401).json({ message: 'Session expired. Please log in again.' });
  req.user = result.rows[0];
  req.sessionHash = hash(token);
  next();
});

export function requireRole(...roles) {
  return (req, res, next) => roles.includes(req.user.role)
    ? next() : res.status(403).json({ message: 'You do not have access to this action.' });
}
