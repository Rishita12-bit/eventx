import { query } from '../../server/db.js';
import { verifyPassword, createToken, setSessionCookie } from '../../server/auth.js';
import { sendJson, readBody, methodNotAllowed, cleanText } from '../../server/http.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return methodNotAllowed(res, ['POST']);
  try {
    const body = readBody(req);
    const email = cleanText(body.email, 120).toLowerCase();
    const password = String(body.password || '');
    if (!email || !password) {
      return sendJson(res, 400, { error: 'Email and password are required.' });
    }

    const rows = await query('SELECT id, name, email, password_hash FROM eventx_users WHERE email = ?', [email]);
    const user = rows[0];
    if (!user || !verifyPassword(password, user.password_hash)) {
      return sendJson(res, 401, { error: 'Invalid email or password.' });
    }

    setSessionCookie(res, createToken(user.id));
    return sendJson(res, 200, { user: { id: Number(user.id), name: user.name, email: user.email } });
  } catch (err) {
    console.error('login error', err);
    return sendJson(res, 500, { error: 'Could not sign in. Please try again.' });
  }
}
