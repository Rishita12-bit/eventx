import { readFileSync, existsSync } from 'node:fs';
import { createClient } from '@libsql/client';

function loadEnvLocal() {
  if (!existsSync('.env.local')) return;
  for (const line of readFileSync('.env.local', 'utf8').split('\n')) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!match) continue;
    const [, key, raw] = match;
    if (process.env[key] === undefined) {
      process.env[key] = raw.replace(/^["']|["']$/g, '');
    }
  }
}

loadEnvLocal();

const url = process.env.TURSO_DATABASE_URL;
const authToken = process.env.TURSO_AUTH_TOKEN;
if (!url) {
  console.error('TURSO_DATABASE_URL is missing.');
  process.exit(1);
}

const db = createClient({ url, authToken });

const statements = [
  `CREATE TABLE IF NOT EXISTS eventx_users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS eventx_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    tagline TEXT NOT NULL,
    description TEXT NOT NULL,
    date TEXT NOT NULL,
    location TEXT NOT NULL,
    mode TEXT NOT NULL DEFAULT 'Online',
    prize TEXT,
    max_team_size INTEGER NOT NULL DEFAULT 4,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS eventx_registrations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES eventx_users(id) ON DELETE CASCADE,
    event_id INTEGER NOT NULL REFERENCES eventx_events(id) ON DELETE CASCADE,
    college TEXT NOT NULL,
    phone TEXT NOT NULL,
    shirt_size TEXT NOT NULL DEFAULT 'M',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE (user_id, event_id)
  )`,
  `CREATE TABLE IF NOT EXISTS eventx_teams (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_id INTEGER NOT NULL REFERENCES eventx_events(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    owner_id INTEGER NOT NULL REFERENCES eventx_users(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE (event_id, name)
  )`,
  `CREATE TABLE IF NOT EXISTS eventx_team_members (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    team_id INTEGER NOT NULL REFERENCES eventx_teams(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES eventx_users(id) ON DELETE CASCADE,
    role TEXT NOT NULL DEFAULT 'member',
    joined_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE (team_id, user_id)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_eventx_registrations_event ON eventx_registrations(event_id)`,
  `CREATE INDEX IF NOT EXISTS idx_eventx_teams_event ON eventx_teams(event_id)`,
  `CREATE INDEX IF NOT EXISTS idx_eventx_team_members_user ON eventx_team_members(user_id)`,
];

for (const sql of statements) {
  await db.execute(sql);
}
console.log('Tables are ready.');

const count = await db.execute('SELECT COUNT(*) AS c FROM eventx_events');
if (Number(count.rows[0].c) === 0) {
  const events = [
    {
      title: 'HackNova 2027',
      tagline: 'Build AI tools that make student life easier.',
      description:
        'A 36-hour flagship hackathon for students and early builders. Pick a track in learning, productivity or campus life, ship a working demo with your team, and pitch to mentors from top product teams.',
      date: '2027-01-18',
      location: 'Mumbai, India',
      mode: 'Hybrid',
      prize: '₹1,00,000 prize pool',
      max_team_size: 4,
    },
    {
      title: 'CodeStorm',
      tagline: '24-hour web development sprint. Ship fast, ship clean.',
      description:
        'A fast-paced online sprint where teams build a complete web product from a surprise theme. Judging is on usability, code quality and the quality of the final demo.',
      date: '2027-02-06',
      location: 'Online',
      mode: 'Online',
      prize: '₹50,000 prize pool',
      max_team_size: 4,
    },
    {
      title: 'GreenByte',
      tagline: 'Climate tech ideas for cleaner cities.',
      description:
        'Work on waste tracking, clean energy, water saving or green mobility. Teams get data sets and mentor sessions with climate-tech founders before the final pitch.',
      date: '2027-02-20',
      location: 'Bengaluru, India',
      mode: 'In person',
      prize: '₹75,000 prize pool',
      max_team_size: 4,
    },
    {
      title: 'FinPulse',
      tagline: 'Fintech innovation jam for students.',
      description:
        'Design and build tools for savings, payments, fraud safety or financial literacy. Teams present to a jury of fintech product leaders and banking partners.',
      date: '2027-03-05',
      location: 'Delhi, India',
      mode: 'Hybrid',
      prize: '₹80,000 prize pool',
      max_team_size: 5,
    },
    {
      title: 'EduForge',
      tagline: 'Ed-tech design and build sprint.',
      description:
        'A weekend sprint to build learning tools for classrooms and self-learners. Solo entries and small teams are welcome. Focus is on accessibility and real classroom impact.',
      date: '2027-03-19',
      location: 'Online',
      mode: 'Online',
      prize: '₹40,000 prize pool',
      max_team_size: 3,
    },
  ];

  for (const e of events) {
    await db.execute({
      sql: `INSERT INTO eventx_events (title, tagline, description, date, location, mode, prize, max_team_size)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [e.title, e.tagline, e.description, e.date, e.location, e.mode, e.prize, e.max_team_size],
    });
  }
  console.log(`Seeded ${events.length} events.`);
} else {
  console.log('Events already exist. Seed skipped.');
}
