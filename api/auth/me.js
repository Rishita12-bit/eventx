import { getSessionUser } from '../../server/auth.js';
import { sendJson, methodNotAllowed } from '../../server/http.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') return methodNotAllowed(res, ['GET']);
  try {
    const user = await getSessionUser(req);
    return sendJson(res, 200, { user: user ? { id: Number(user.id), name: user.name, email: user.email } : null });
  } catch (err) {
    console.error('me error', err);
    return sendJson(res, 500, { error: 'Could not load session.' });
  }
}
