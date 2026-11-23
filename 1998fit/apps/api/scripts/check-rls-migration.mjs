// CI: prisma/rls.sql is the source of truth for RLS. It must equal the concatenation (in order) of every
// migration whose folder name ends in "_rls" — so RLS changes always ship as a new migration.
import { readdirSync, readFileSync } from 'node:fs';
const dir = new URL('../prisma/migrations/', import.meta.url);
const parts = readdirSync(dir)
  .filter((d) => /_rls$/.test(d))
  .sort()
  .map((d) => readFileSync(new URL(`${d}/migration.sql`, dir), 'utf8'));
const source = readFileSync(new URL('../prisma/rls.sql', import.meta.url), 'utf8');
if (parts.join('\n') !== source) {
  console.error('prisma/rls.sql != concatenation of *_rls migrations. Append your change to rls.sql AND add a new NNNN_<name>_rls migration with the same text.');
  process.exit(1);
}
console.log(`rls.sql matches ${parts.length} RLS migration(s)`);
