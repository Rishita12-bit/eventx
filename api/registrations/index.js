import { query, run } from '../../server/db.js';
import { getSessionUser } from '../../server/auth.js';
import { sendJson, readBody, methodNotAllowed, cleanText } from '../../server/http.js';

export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'POST') {
    return methodNotAllowed(res, ['GET', 'POST']);
  }
  try {
    const user = await getSessionUser(req);
    if (!user) return sendJson(res, 401, { error: 'Please sign in to continue.' });
    const userId = Number(user.id);

    if (req.method === 'GET') {
      const rows = await query(
        `SELECT r.id, r.event_id, r.college, r.phone, r.shirt_size, r.created_at,
                e.title AS event_title, e.date AS event_date, e.location AS event_location,
                e.mode AS event_mode, e.max_team_size,
                (SELECT COUNT(*) FROM eventx_teams t WHERE t.event_id = e.id) AS team_count
         FROM eventx_registrations r
         JOIN eventx_events e ON e.id = r.event_id
         WHERE r.user_id = ?
         ORDER BY r.created_at DESC`,
        [userId]
      );
      const registrations = rows.map((row) => ({
        ...row,
        id: Number(row.id),
        event_id: Number(row.event_id),
        max_team_size: Number(row.max_team_size),
        team_count: Number(row.team_count),
      }));
      return sendJson(res, 200, { registrations });
    }

    const body = readBody(req);
    const eventId = Number(body.eventId);
    const college = cleanText(body.college, 120);
    const phone = cleanText(body.phone, 20);
    const shirtSize = cleanText(body.shirtSize, 5).toUpperCase() || 'M';

    if (!Number.isInteger(eventId) || eventId <= 0) {
      return sendJson(res, 400, { error: 'Please choose a valid event.' });
    }
    if (college.length < 2) return sendJson(res, 400, { error: 'Please enter your college or organization.' });
    if (!/^[0-9+\-\s]{7,20}$/.test(phone)) return sendJson(res, 400, { error: 'Please enter a valid phone number.' });
    if (!['XS', 'S', 'M', 'L', 'XL', 'XXL'].includes(shirtSize)) {
      return sendJson(res, 400, { error: 'Please choose a valid T-shirt size.' });
    }

    const events = await query('SELECT id FROM eventx_events WHERE id = ?', [eventId]);
    if (events.length === 0) return sendJson(res, 404, { error: 'Event not found.' });

    const duplicate = await query(
      'SELECT id FROM eventx_registrations WHERE user_id = ? AND event_id = ?',
      [userId, eventId]
    );
    if (duplicate.length > 0) {
      return sendJson(res, 409, { error: 'You are already registered for this event.' });
    }

    const result = await run(
      'INSERT INTO eventx_registrations (user_id, event_id, college, phone, shirt_size) VALUES (?, ?, ?, ?, ?)',
      [userId, eventId, college, phone, shirtSize]
    );
    return sendJson(res, 201, {
      registration: {
        id: Number(result.lastInsertRowid),
        event_id: eventId,
        college,
        phone,
        shirt_size: shirtSize,
      },
    });
  } catch (err) {
    if (String(err?.message || '').includes('UNIQUE')) {
      return sendJson(res, 409, { error: 'You are already registered for this event.' });
    }
    console.error('registrations error', err);
    return sendJson(res, 500, { error: 'Could not process registration.' });
  }
}
