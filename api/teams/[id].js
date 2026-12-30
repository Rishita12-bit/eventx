import { query, run } from '../../server/db.js';
import { getSessionUser } from '../../server/auth.js';
import { sendJson, readBody, methodNotAllowed, cleanText, isValidEmail } from '../../server/http.js';

export default async function handler(req, res) {
  if (req.method !== 'PATCH' && req.method !== 'DELETE') {
    return methodNotAllowed(res, ['PATCH', 'DELETE']);
  }
  try {
    const user = await getSessionUser(req);
    if (!user) return sendJson(res, 401, { error: 'Please sign in to continue.' });
    const userId = Number(user.id);
    const teamId = Number(req.query.id);
    if (!Number.isInteger(teamId) || teamId <= 0) {
      return sendJson(res, 400, { error: 'Invalid team.' });
    }

    const teams = await query(
      `SELECT t.id, t.name, t.event_id, t.owner_id, e.max_team_size
       FROM eventx_teams t JOIN eventx_events e ON e.id = t.event_id WHERE t.id = ?`,
      [teamId]
    );
    const team = teams[0];
    if (!team) return sendJson(res, 404, { error: 'Team not found.' });
    if (Number(team.owner_id) !== userId) {
      return sendJson(res, 403, { error: 'Only the team owner can change this team.' });
    }
    const eventId = Number(team.event_id);
    const maxSize = Number(team.max_team_size);

    if (req.method === 'DELETE') {
      await run('DELETE FROM eventx_team_members WHERE team_id = ?', [teamId]);
      await run('DELETE FROM eventx_teams WHERE id = ?', [teamId]);
      return sendJson(res, 200, { ok: true });
    }

    const body = readBody(req);
    const action = cleanText(body.action, 20);

    if (action === 'rename') {
      const name = cleanText(body.name, 60);
      if (name.length < 3) return sendJson(res, 400, { error: 'Team name must be at least 3 characters.' });
      const clash = await query(
        'SELECT id FROM eventx_teams WHERE event_id = ? AND lower(name) = lower(?) AND id != ?',
        [eventId, name, teamId]
      );
      if (clash.length > 0) return sendJson(res, 409, { error: 'A team with this name already exists for this event.' });
      await run('UPDATE eventx_teams SET name = ? WHERE id = ?', [name, teamId]);
      return sendJson(res, 200, { team: { id: teamId, name } });
    }

    if (action === 'addMember') {
      const email = cleanText(body.email, 120).toLowerCase();
      if (!isValidEmail(email)) return sendJson(res, 400, { error: 'Please enter a valid email address.' });

      const memberCountRows = await query('SELECT COUNT(*) AS c FROM eventx_team_members WHERE team_id = ?', [teamId]);
      if (Number(memberCountRows[0].c) >= maxSize) {
        return sendJson(res, 409, { error: `This team is full. Maximum size is ${maxSize} members.` });
      }

      const users = await query('SELECT id, name, email FROM eventx_users WHERE email = ?', [email]);
      const target = users[0];
      if (!target) {
        return sendJson(res, 404, { error: 'No EventX user found with that email. Ask them to sign up first.' });
      }
      const targetId = Number(target.id);

      const targetReg = await query(
        'SELECT id FROM eventx_registrations WHERE user_id = ? AND event_id = ?',
        [targetId, eventId]
      );
      if (targetReg.length === 0) {
        return sendJson(res, 400, { error: 'That user is not registered for this event.' });
      }

      const already = await query(
        `SELECT t.id, t.name FROM eventx_teams t JOIN eventx_team_members m ON m.team_id = t.id
         WHERE m.user_id = ? AND t.event_id = ?`,
        [targetId, eventId]
      );
      if (already.length > 0) {
        return sendJson(res, 409, { error: 'That user is already in another team for this event.' });
      }

      await run("INSERT INTO eventx_team_members (team_id, user_id, role) VALUES (?, ?, 'member')", [teamId, targetId]);
      return sendJson(res, 201, {
        member: { id: targetId, name: target.name, email: target.email, role: 'member' },
      });
    }

    if (action === 'removeMember') {
      const memberId = Number(body.userId);
      if (!Number.isInteger(memberId) || memberId <= 0) {
        return sendJson(res, 400, { error: 'Invalid member.' });
      }
      if (memberId === userId) {
        return sendJson(res, 400, { error: 'The owner cannot be removed. Delete the team instead.' });
      }
      await run('DELETE FROM eventx_team_members WHERE team_id = ? AND user_id = ?', [teamId, memberId]);
      return sendJson(res, 200, { ok: true });
    }

    return sendJson(res, 400, { error: 'Unknown action.' });
  } catch (err) {
    console.error('team detail error', err);
    return sendJson(res, 500, { error: 'Could not update team.' });
  }
}
