import { chromium } from '@playwright/test';

const BASE = 'http://localhost:5173';
const browser = await chromium.launch({ channel: 'chromium' });
const page = await browser.newPage({ viewport: { width: 320, height: 720 } });

function report(label) {
  return page.evaluate((name) => {
    const width = window.innerWidth;
    const offenders = [];
    for (const node of document.querySelectorAll('*')) {
      const rect = node.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) continue;
      if (rect.right > width + 0.5) {
        const style = getComputedStyle(node);
        offenders.push({
          tag: node.tagName.toLowerCase(),
          cls: typeof node.className === 'string' ? node.className.slice(0, 60) : '',
          right: Number(rect.right.toFixed(2)),
          width: Number(rect.width.toFixed(2)),
          overflowX: style.overflowX,
          whiteSpace: style.whiteSpace,
        });
      }
    }
    return {
      label: name,
      path: window.location.pathname,
      innerWidth: width,
      documentScrollWidth: document.documentElement.scrollWidth,
      bodyScrollWidth: document.body.scrollWidth,
      offenders: offenders.slice(0, 12),
    };
  }, label);
}

// 1. Foundation page, backend absent (no mock) — same as foundation.spec.ts.
await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.shell-sidebar');
await page.waitForTimeout(1200);
console.log(JSON.stringify(await report('foundation-no-mock'), null, 2));

// 2. Dashboard test sequence.
await page.route('**/api/auth/me', (route) => route.fulfill({ json: { authenticated: false } }));
await page.route('**/api/dashboard/members', (route) => route.fulfill({
  json: { totalMembers: '0', activeMembers: '0' },
}));
await page.goto(`${BASE}/dashboard`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.shell-sidebar');
await page.waitForTimeout(400);
const expand = page.getByRole('button', { name: 'Expand navigation' });
if (await expand.isVisible()) await expand.click();
await page.getByRole('button', { name: 'Collapse navigation' }).click();
await page.getByRole('button', { name: 'Expand navigation' }).click();
const accounts = page.getByRole('button', { name: 'Accounts', exact: true });
await accounts.click();
console.log(JSON.stringify(await report('accounts-expanded'), null, 2));
await accounts.click();
await page.getByRole('button', { name: 'Members', exact: true }).click();
console.log(JSON.stringify(await report('members-tab'), null, 2));
await page.getByRole('button', { name: 'Loans', exact: true }).click();
console.log(JSON.stringify(await report('loans-tab'), null, 2));

await browser.close();
