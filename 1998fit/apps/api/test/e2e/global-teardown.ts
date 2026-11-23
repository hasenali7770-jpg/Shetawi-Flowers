import { readFileSync } from 'node:fs';
import { Client } from 'pg';
import { STATE_FILE } from './global-setup';

export default async function globalTeardown() {
  const g = globalThis as unknown as Record<string, { stop?: () => Promise<unknown> } | undefined>;
  if (g.__PG__?.stop) {
    await Promise.all([g.__PG__.stop(), g.__REDIS__?.stop?.()]);
    return;
  }
  const s = JSON.parse(readFileSync(STATE_FILE, 'utf8'));
  const admin = new Client({ connectionString: s.adminUrl });
  await admin.connect();
  await admin.query(`DROP DATABASE IF EXISTS ${s.dbName} WITH (FORCE)`);
  await admin.end();
}
