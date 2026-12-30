import { query, run } from '../../server/db.js';
import { hashPassword, createToken, setSessionCookie } from '../../server/auth.js';
import { sendJson, readBody, methodNotAllowed, cleanText, isValidEmail } from '../../server/http.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return methodNotAllowed(res, ['POST']);
  try {
    const body = readBody(req);
    const name = cleanText(body.name, 80);
    const email = cleanText(body.email, 120).toLowerCase();
    const password = String(body.password || '');

    if (name.length < 2) return sendJson(res, 400, { error: 'Please enter your full name.' });
    if (!isValidEmail(email)) return sendJson(res, 400, { error: 'Please enter a valid email address.' });
    if (password.length < 6) return sendJson(res, 400, { error: 'Password must be at least 6 characters.' });

    const existing = await query('SELECT id FROM eventx_users WHERE email = ?', [email]);
    if (existing.length > 0) {
      return sendJson(res, 409, { error: 'An account with this email already exists.' });
    }

    const result = await run(
      'INSERT INTO eventx_users (name, email, password_hash) VALUES (?, ?, ?)',
      [name, email, hashPassword(password)]
    );
    const userId = Number(result.lastInsertRowid);
    setSessionCookie(res, createToken(userId));
    return sendJson(res, 201, { user: { id: userId, name, email } });
  } catch (err) {
    console.error('register error', err);
    return sendJson(res, 500, { error: 'Could not create account. Please try again.' });
  }
}
