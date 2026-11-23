import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseRepString } from '../src';

// Every rep string in the provided seed must be parseable (seed import depends on it).
describe('seed.json rep strings', () => {
  const seed = JSON.parse(readFileSync(join(__dirname, '..', '..', '..', 'seed', 'seed.json'), 'utf8'));
  const reps = new Set<string>();
  for (const p of seed.programs) for (const d of p.days) for (const i of d.items) reps.add(i.reps);
  for (const r of reps) it(`parses "${r}"`, () => expect(parseRepString(r)).not.toBeNull());
});
