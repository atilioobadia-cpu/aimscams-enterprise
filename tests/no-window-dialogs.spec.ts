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

test('no window.alert/confirm/prompt in frontend source', () => {
  const files = walk('src');
  const hits: string[] = [];
  for (const f of files) {
    const content = readFileSync(f, 'utf8');
    if (/window\.(alert|confirm|prompt)\s*\(/.test(content)) hits.push(f);
  }
  expect(hits, hits.join('\n')).toEqual([]);
});
