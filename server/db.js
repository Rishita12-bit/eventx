import { createClient } from '@libsql/client';

let client;

export function getDb() {
  if (!client) {
    const url = process.env.TURSO_DATABASE_URL;
    if (!url) throw new Error('TURSO_DATABASE_URL is not set');
    client = createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN || undefined });
  }
  return client;
}

export async function query(sql, args = []) {
  const result = await getDb().execute({ sql, args });
  return result.rows;
}

export async function run(sql, args = []) {
  return getDb().execute({ sql, args });
}
