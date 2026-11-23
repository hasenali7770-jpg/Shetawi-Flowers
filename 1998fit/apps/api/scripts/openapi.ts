// Writes packages/api-client/openapi.json (input for the generated client in phase 1). Needs no DB connection.
import 'reflect-metadata';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createApp, openApiDocument } from '../src/bootstrap';
import { loadEnv } from '../src/config/env';

async function main() {
  const env = loadEnv({
    ...process.env,
    DATABASE_URL: process.env.DATABASE_URL ?? 'postgresql://x:x@localhost:5432/x',
    DATABASE_SYSTEM_URL: process.env.DATABASE_SYSTEM_URL ?? 'postgresql://x:x@localhost:5432/x',
    REDIS_URL: process.env.REDIS_URL ?? 'redis://localhost:6379',
    JWT_SECRET: process.env.JWT_SECRET ?? 'openapi-generation-only-secret-32chars',
    OTP_PEPPER: process.env.OTP_PEPPER ?? 'openapi-generation-only-pepper-32chars',
    APP_ENV: 'test',
  });
  const app = await createApp(env);
  const doc = openApiDocument(app);
  const out = join(__dirname, '..', '..', '..', 'packages', 'api-client', 'openapi.json');
  writeFileSync(out, JSON.stringify(doc, null, 2) + '\n');
  console.log(`wrote ${out} (${Object.keys(doc.paths).length} paths)`);
  await app.close();
  process.exit(0);
}
void main();
