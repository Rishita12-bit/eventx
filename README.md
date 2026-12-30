# EventX — Hackathon Registration & Team Management

PS 04 solution. A minimal, responsive white-theme platform where participants view hackathons, register, create teams and manage members. Team changes are limited to the team owner, and dashboards are protected by login.

## Features

- **Events:** browse upcoming hackathons with date, mode, location, prize and team size.
- **Accounts:** sign up, log in, secure logout. Passwords are hashed with scrypt, sessions use an HttpOnly signed cookie.
- **Registration:** register for an event with college, phone and T-shirt size. Duplicate registrations are blocked in the API and by a database unique key.
- **Teams:** create a team for a registered event, add members by email (must be registered for the same event), remove members, rename or delete a team. Only the owner can change the team. Team size is capped by the event.
- **Dashboard:** shows your registrations and teams.

## Tech stack

- React + Vite (single page app)
- Node.js serverless functions on Vercel (`/api`)
- Turso (libSQL / SQLite) database
- Custom email + password auth with scrypt and HMAC-signed session cookies

## Data model

Tables are prefixed with `eventx_` so they can share a database safely: `eventx_users`, `eventx_events`, `eventx_registrations` (unique `user_id` + `event_id`), `eventx_teams` (unique `event_id` + `name`), `eventx_team_members` (unique `team_id` + `user_id`).

## API

| Method | Path | Description |
| --- | --- | --- |
| POST | `/api/auth/register` | Create account and start session |
| POST | `/api/auth/login` | Log in |
| POST | `/api/auth/logout` | Clear session cookie |
| GET | `/api/auth/me` | Current user |
| GET | `/api/events` | List events with registration counts |
| GET | `/api/registrations` | My registrations (auth) |
| POST | `/api/registrations` | Register for an event, blocks duplicates (auth) |
| GET | `/api/teams` | My teams with members (auth) |
| POST | `/api/teams` | Create a team for a registered event (auth) |
| PATCH | `/api/teams/:id` | `rename`, `addMember`, `removeMember` (team owner only) |
| DELETE | `/api/teams/:id` | Delete team (team owner only) |

## Environment variables

| Name | Purpose |
| --- | --- |
| `TURSO_DATABASE_URL` | libSQL database URL |
| `TURSO_AUTH_TOKEN` | libSQL auth token |
| `AUTH_SECRET` | Secret used to sign session tokens |

## Local development

```bash
npm install
cp .env.example .env.local   # fill in values
npm run setup-db             # create tables and seed events
npx vercel dev               # serves the app and /api on http://localhost:3000
```
