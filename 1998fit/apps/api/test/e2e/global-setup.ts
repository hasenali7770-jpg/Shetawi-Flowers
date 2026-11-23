import { execSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Client } from 'pg';

/**
 * Starts throw-away Postgres 16 + Redis with Testcontainers (CI default), or — when TEST_PG_ADMIN_URL and
 * TEST_REDIS_URL are set — creates a fresh database on an existing server. Then runs migrations (incl. RLS).
 */
export const STATE_FILE = join(tmpdir(), '1998fit-e2e.json');

export default async function globalSetup() {
  let adminUrl = process.env.TEST_PG_ADMIN_URL;
  let redisUrl = process.env.TEST_REDIS_URL;
  const g = globalThis as Record<string, unknown>;
  if (!adminUrl || !redisUrl) {
    const { PostgreSqlContainer } = await import('@testcontainers/postgresql');
    const { RedisContainer } = await import('@testcontainers/redis');
    const [pg, redis] = await Promise.all([
      new PostgreSqlContainer('postgres:16-alpine').withUsername('postgres').withPassword('postgres').start(),
      new RedisContainer('redis:7-alpine').start(),
    ]);
    g.__PG__ = pg;
    g.__REDIS__ = redis;
    adminUrl = `postgresql://postgres:postgres@${pg.getHost()}:${pg.getPort()}/postgres`;
    redisUrl = `redis://${redis.getHost()}:${redis.getPort()}`;
  }
  const dbName = `fit_e2e_${Date.now()}`;
  const admin = new Client({ connectionString: adminUrl });
  await admin.connect();
  await admin.query(`DO $$ BEGIN
      IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'fit_owner') THEN CREATE ROLE fit_owner LOGIN PASSWORD 'fit_owner' CREATEDB; END IF;
      IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'fit_app') THEN CREATE ROLE fit_app LOGIN PASSWORD 'fit_app'; END IF;
    END $$;`);
  await admin.query(`CREATE DATABASE ${dbName} OWNER fit_owner`);
  await admin.end();
  const u = new URL(adminUrl);
  const at = (user: string) => `postgresql://${user}:${user}@${u.hostname}:${u.port || 5432}/${dbName}`;
  const state = { DATABASE_SYSTEM_URL: at('fit_owner'), DATABASE_URL: at('fit_app'), REDIS_URL: redisUrl, adminUrl, dbName };
  execSync('npx prisma migrate deploy', { env: { ...process.env, DATABASE_SYSTEM_URL: state.DATABASE_SYSTEM_URL }, stdio: 'pipe' });
  writeFileSync(STATE_FILE, JSON.stringify(state));
}
