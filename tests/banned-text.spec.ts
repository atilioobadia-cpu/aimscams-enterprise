import { test, expect } from '@playwright/test';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const BANNED = ['Report data', 'Showing records in your granted branch scope', 'â€—', 'â€¦', 'Values are integer minor units'];

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) walk(p, out);
    else if (/\.(tsx|ts)$/.test(name)) out.push(p);
  }
  return out;
}

test('no banned UI text in frontend source', () => {
  const files = walk('src');
  const hits: string[] = [];
  for (const f of files) {
    const content = readFileSync(f, 'utf8');
    for (const b of BANNED) {
      if (content.includes(b)) hits.push(`${f}: ${b}`);
    }
  }
  // REDUCING_BALANCE... enum codes check (regex) — allow in formatter helpers
  for (const f of files) {
    if (f.endsWith('loanFormatters.ts') || f.endsWith('enumLabels.ts') || f.endsWith('LoanApplicationsPage.tsx')) continue;
    const content = readFileSync(f, 'utf8');
    if (/REDUCING_BALANCE_[A-Z_]+/.test(content)) hits.push(`${f}: enum code`);
  }
  expect(hits, hits.join('\n')).toEqual([]);
});
