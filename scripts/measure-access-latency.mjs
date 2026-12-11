import { chromium } from '@playwright/test';

const BASE = process.env.BASE_URL ?? 'http://localhost:5173';
const PARALLEL = Number(process.env.PARALLEL ?? 8);
const ROUNDS = Number(process.env.ROUNDS ?? 3);

const browser = await chromium.launch({ channel: 'chromium' });

async function timedPage(index) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const started = Date.now();
  await page.goto(`${BASE}/access`, { waitUntil: 'domcontentloaded' });
  const domMs = Date.now() - started;
  await page.getByRole('heading', { name: 'Login' }).waitFor({ state: 'visible', timeout: 30000 });
  const loginMs = Date.now() - started;
  const probe = await page.evaluate(() => {
    const nav = performance.getEntriesByType('navigation')[0];
    const session = performance
      .getEntriesByType('resource')
      .filter((entry) => entry.name.includes('/api/auth/me'))
      .map((entry) => ({
        duration: Math.round(entry.duration),
        startTime: Math.round(entry.startTime),
        responseStatus: entry.responseStatus,
      }));
    return {
      domContentLoaded: nav ? Math.round(nav.domContentLoadedEventEnd) : null,
      loadEvent: nav ? Math.round(nav.loadEventEnd) : null,
      sessionRequests: session,
    };
  });
  await page.close();
  return { index, domMs, loginMs, ...probe };
}

const rounds = [];
for (let round = 1; round <= ROUNDS; round += 1) {
  const results = await Promise.all(Array.from({ length: PARALLEL }, (_, i) => timedPage(i)));
  rounds.push({
    round,
    maxLoginMs: Math.max(...results.map((r) => r.loginMs)),
    minLoginMs: Math.min(...results.map((r) => r.loginMs)),
    results,
  });
}

console.log(JSON.stringify({ base: BASE, parallel: PARALLEL, rounds }, null, 2));
await browser.close();
