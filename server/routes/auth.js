import { Router } from 'express';
import { hashPassword, verifyPassword, signToken, sanitizeUser } from '../auth.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function createAuthRouter({ db, auth }) {
  const router = Router();

  router.post('/signup', (req, res) => {
    const { email, password, name } = req.body || {};
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanName = String(name || '').trim();
    const cleanPassword = String(password || '');

    if (!EMAIL_RE.test(cleanEmail)) {
      return res.status(400).json({ error: 'Please provide a valid email address.' });
    }
    if (cleanName.length < 2 || cleanName.length > 60) {
      return res.status(400).json({ error: 'Name must be between 2 and 60 characters.' });
    }
    if (cleanPassword.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }

    const existing = db.getUserByEmail(cleanEmail);
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    // M1 security: ignore any client-supplied role; signups are ALWAYS 'fan'
    const userRow = db.createUser({
      email: cleanEmail,
      passwordHash: hashPassword(cleanPassword),
      name: cleanName,
      role: 'fan',
    });

    const user = sanitizeUser(userRow);
    const token = signToken(user);
    return res.status(201).json({ token, user });
  });

  router.post('/login', (req, res) => {
    const { email, password } = req.body || {};
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanPassword = String(password || '');

    if (!cleanEmail || !cleanPassword) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const userRow = db.getUserByEmail(cleanEmail);
    if (!userRow || !verifyPassword(cleanPassword, userRow.password_hash)) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const user = sanitizeUser(userRow);
    const token = signToken(user);
    return res.json({ token, user });
  });

  router.get('/me', auth.requireAuth, (req, res) => {
    return res.json({ user: req.user });
  });

  return router;
}
