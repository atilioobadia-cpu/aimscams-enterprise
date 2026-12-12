import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';

const BASE = process.env.BASE_URL ?? 'http://localhost:5173';
const OUT = 'ui-evidence';

const browser = await chromium.launch({ channel: 'chromium' });
await mkdir(OUT, { recursive: true });

async function mockApi(page) {
  await page.route('**/api/auth/me', (route) => route.fulfill({
    json: { authenticated: true, userId: 'synthetic', name: 'Synthetic staff' },
  }));
  await page.route('**/api/dashboard/members', (route) => route.fulfill({
    json: { totalMembers: '0', activeMembers: '0' },
  }));
  await page.route('**/api/auth/logout', (route) => route.fulfill({ status: 200 }));
}

async function collapse(page) {
  const collapseButton = page.getByRole('button', { name: 'Collapse navigation' });
  if (await collapseButton.count()) {
    await collapseButton.click();
    await page.waitForTimeout(350);
    return true;
  }
  return false;
}

async function expand(page) {
  const expandButton = page.getByRole('button', { name: 'Expand navigation' });
  if (await expandButton.count()) {
    await expandButton.click();
    await page.waitForTimeout(350);
    return true;
  }
  return false;
}

async function probe(page) {
  return page.evaluate(() => {
    const sidebar = document.querySelector('.shell-sidebar');
    const main = document.querySelector('.shell-main');
    const rect = (node) => {
      if (!node) return null;
      const box = node.getBoundingClientRect();
      return {
        x: Number(box.x.toFixed(2)), width: Number(box.width.toFixed(2)),
        right: Number(box.right.toFixed(2)), height: Number(box.height.toFixed(2)),
      };
    };
    return {
      path: window.location.pathname,
      innerWidth: window.innerWidth,
      documentScrollWidth: document.documentElement.scrollWidth,
      overflows: document.documentElement.scrollWidth > window.innerWidth,
      sidebar: sidebar ? { ...rect(sidebar), position: getComputedStyle(sidebar).position } : null,
      main: rect(main),
      hasSidebar: Boolean(sidebar),
      h1: document.querySelector('h1')?.textContent?.trim() ?? null,
      headingVisible: Boolean(document.querySelector('h1')),
    };
  });
}

const responsive = { viewports: [], access: null, overlay: null };

for (const width of [320, 1366, 1920]) {
  const page = await browser.newPage({ viewport: { width, height: 900 } });
  await mockApi(page);
  const states = {};
  for (const path of ['/', '/dashboard', '/clients']) {
    await page.goto(`${BASE}${path}`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.shell-sidebar');
    await page.waitForTimeout(400);
    await expand(page);
    const expanded = await probe(page);

    if (expanded.sidebar) {
      await collapse(page);
      states[`${path}:collapsed`] = await probe(page);
      await expand(page);
    }
    states[`${path}:expanded`] = expanded;

    if (width === 320 && path === '/dashboard') {
      await page.screenshot({ path: `${OUT}/dashboard-320-expanded.png`, fullPage: true });
      await collapse(page);
      await page.screenshot({ path: `${OUT}/dashboard-320-collapsed.png`, fullPage: true });
      const overlay = await page.evaluate(() => {
        const sidebar = document.querySelector('.shell-sidebar');
        // Width transitions over 150ms; pin it open and disable the transition so
        // the measurement is the settled expanded geometry, not a mid-animation frame.
        sidebar.style.transition = 'none';
        sidebar.classList.remove('is-collapsed');
        const main = document.querySelector('.shell-main').getBoundingClientRect();
        const box = sidebar.getBoundingClientRect();
        const result = {
          expandedSidebarPosition: getComputedStyle(sidebar).position,
          expandedSidebarLeft: Number(box.left.toFixed(2)),
          expandedSidebarWidth: Number(box.width.toFixed(2)),
          mainLeft: Number(main.left.toFixed(2)),
          mainRight: Number(main.right.toFixed(2)),
          mainOverlappedBySidebar: box.right > main.left + 0.5,
          documentScrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
        };
        sidebar.classList.add('is-collapsed');
        sidebar.style.transition = '';
        return result;
      });
      responsive.overlay = overlay;
    }
  }
  responsive.viewports.push({ width, states });
  await page.close();
}

const accessPage = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
await accessPage.route('**/api/auth/me', (route) => route.fulfill({ json: { authenticated: false } }));
await accessPage.goto(`${BASE}/access`, { waitUntil: 'domcontentloaded' });
await accessPage.waitForSelector('form, .access-card');
await accessPage.waitForTimeout(300);
responsive.access = await accessPage.evaluate(() => {
  const input = document.querySelector('.access-field input');
  const button = document.querySelector('.access-card button');
  const card = document.querySelector('.access-card');
  return {
    hasSidebar: Boolean(document.querySelector('.shell-sidebar')),
    heading: document.querySelector('h1')?.textContent?.trim() ?? null,
    inputHeight: input ? Number(input.getBoundingClientRect().height.toFixed(2)) : null,
    inputBackground: input ? getComputedStyle(input).backgroundColor : null,
    buttonHeight: button ? Number(button.getBoundingClientRect().height.toFixed(2)) : null,
    buttonTextTransform: button ? getComputedStyle(button).textTransform : null,
    buttonLetterSpacing: button ? getComputedStyle(button).letterSpacing : null,
    cardBackground: card ? getComputedStyle(card).backgroundColor : null,
    documentScrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
    fontFamily: getComputedStyle(document.body).fontFamily,
  };
});
await accessPage.screenshot({ path: `${OUT}/access-1920.png`, fullPage: true });
await accessPage.close();

await writeFile(`${OUT}/responsive.json`, JSON.stringify(responsive, null, 2));
console.log(JSON.stringify(responsive, null, 2));
await browser.close();
