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
      const teamRows = await query(
        `SELECT t.id, t.name, t.event_id, t.owner_id, t.created_at,
                e.title AS event_title, e.date AS event_date, e.max_team_size,
                (SELECT COUNT(*) FROM eventx_team_members m WHERE m.team_id = t.id) AS member_count
         FROM eventx_teams t
         JOIN eventx_events e ON e.id = t.event_id
         JOIN eventx_team_members my ON my.team_id = t.id AND my.user_id = ?
         ORDER BY t.created_at DESC`,
        [userId]
      );
      const memberRows = await query(
        `SELECT m.team_id, m.user_id, m.role, m.joined_at, u.name, u.email
         FROM eventx_team_members m
         JOIN eventx_users u ON u.id = m.user_id
         JOIN eventx_team_members me ON me.team_id = m.team_id AND me.user_id = ?
         ORDER BY m.joined_at ASC`,
        [userId]
      );
      const membersByTeam = new Map();
      for (const row of memberRows) {
        const key = Number(row.team_id);
        if (!membersByTeam.has(key)) membersByTeam.set(key, []);
        membersByTeam.get(key).push({
          id: Number(row.user_id),
          role: row.role,
          name: row.name,
          email: row.email,
          joined_at: row.joined_at,
        });
      }
      const teams = teamRows.map((row) => ({
        id: Number(row.id),
        event_id: Number(row.event_id),
        owner_id: Number(row.owner_id),
        name: row.name,
        created_at: row.created_at,
        event_title: row.event_title,
        event_date: row.event_date,
        max_team_size: Number(row.max_team_size),
        members: membersByTeam.get(Number(row.id)) || [],
      }));
      return sendJson(res, 200, { teams, userId });
    }

    const body = readBody(req);
    const eventId = Number(body.eventId);
    const name = cleanText(body.name, 60);

    if (!Number.isInteger(eventId) || eventId <= 0) {
      return sendJson(res, 400, { error: 'Please choose a valid event.' });
    }
    if (name.length < 3) return sendJson(res, 400, { error: 'Team name must be at least 3 characters.' });

    const events = await query('SELECT id, title FROM eventx_events WHERE id = ?', [eventId]);
    if (events.length === 0) return sendJson(res, 404, { error: 'Event not found.' });

    const reg = await query(
      'SELECT id FROM eventx_registrations WHERE user_id = ? AND event_id = ?',
      [userId, eventId]
    );
    if (reg.length === 0) {
      return sendJson(res, 403, { error: 'Register for this event before you create a team.' });
    }

    const existingTeam = await query(
      `SELECT t.id, t.name FROM eventx_teams t
       JOIN eventx_team_members m ON m.team_id = t.id
       WHERE m.user_id = ? AND t.event_id = ?`,
      [userId, eventId]
    );
    if (existingTeam.length > 0) {
      return sendJson(res, 409, { error: `You are already in team "${existingTeam[0].name}" for this event.` });
    }

    const duplicateName = await query(
      'SELECT id FROM eventx_teams WHERE event_id = ? AND lower(name) = lower(?)',
      [eventId, name]
    );
    if (duplicateName.length > 0) {
      return sendJson(res, 409, { error: 'A team with this name already exists for this event.' });
    }

    const result = await run(
      'INSERT INTO eventx_teams (event_id, name, owner_id) VALUES (?, ?, ?)',
      [eventId, name, userId]
    );
    const teamId = Number(result.lastInsertRowid);
    await run(
      "INSERT INTO eventx_team_members (team_id, user_id, role) VALUES (?, ?, 'owner')",
      [teamId, userId]
    );

    return sendJson(res, 201, { team: { id: teamId, event_id: eventId, name, owner_id: userId } });
  } catch (err) {
    if (String(err?.message || '').includes('UNIQUE')) {
      return sendJson(res, 409, { error: 'That team name is already taken for this event.' });
    }
    console.error('teams error', err);
    return sendJson(res, 500, { error: 'Could not process team request.' });
  }
}
