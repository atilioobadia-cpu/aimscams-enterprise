import { test, expect } from '@playwright/test';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) walk(p, out);
    else if (/\.(tsx|ts)$/.test(name)) out.push(p);
  }
  return out;
}

const ALLOWLIST = new Set([
  'src/api/client.ts',
  'src/api/transactions.ts',
  'src/session/AuthProvider.tsx',
  'src/SessionLockOverlay.tsx',
  'src/StaffAccess.tsx',
]);

test('mutations are accompanied by notify (allowlisted api/auth files exempt)', () => {
  const files = walk('src');
  const hits: string[] = [];
  for (const f of files) {
    const content = readFileSync(f, 'utf8');
    const hasMutation = /method:\s*['"](?:POST|PUT|PATCH|DELETE)['"]/.test(content);
    if (!hasMutation) continue;
    const rel = f.replace(/\\/g, '/');
    if (ALLOWLIST.has(rel)) continue;
    if (!content.includes("from '../ui/notify'") && !content.includes("from './ui/notify'") && !content.includes("from '../../ui/notify'") && !content.includes("from './notify'") && !content.includes("from '../notify'")) {
      hits.push(`${rel}: mutation without notify import`);
    }
  }
  expect(hits, hits.join('\n')).toEqual([]);
});
