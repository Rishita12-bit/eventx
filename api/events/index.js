import { query } from '../../server/db.js';
import { sendJson, methodNotAllowed } from '../../server/http.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') return methodNotAllowed(res, ['GET']);
  try {
    const rows = await query(`
      SELECT e.id, e.title, e.tagline, e.description, e.date, e.location, e.mode,
             e.prize, e.max_team_size, e.created_at,
             (SELECT COUNT(*) FROM eventx_registrations r WHERE r.event_id = e.id) AS registered_count
      FROM eventx_events e
      ORDER BY e.date ASC
    `);
    const events = rows.map((row) => ({
      ...row,
      id: Number(row.id),
      max_team_size: Number(row.max_team_size),
      registered_count: Number(row.registered_count),
    }));
    return sendJson(res, 200, { events });
  } catch (err) {
    console.error('events error', err);
    return sendJson(res, 500, { error: 'Could not load events.' });
  }
}
