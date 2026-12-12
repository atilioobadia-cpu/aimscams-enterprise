import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';

const BASE = process.env.BASE_URL ?? 'http://localhost:5173';
const OUT = 'ui-evidence';

const browser = await chromium.launch({ channel: 'chromium' });
await mkdir(OUT, { recursive: true });

const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
await page.route('**/api/auth/me', (route) => route.fulfill({ json: { authenticated: false } }));
await page.route('**/api/dashboard/members', (route) => route.fulfill({
  json: { totalMembers: '0', activeMembers: '0' },
}));

await page.goto(`${BASE}/dashboard`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.shell-sidebar');

// Expand every group so child icons are measurable too.
for (let i = 0; i < 30; i += 1) {
  const button = page.locator('.shell-nav-button[aria-expanded="false"]').first();
  if (!(await button.count())) break;
  await button.click();
}
await page.waitForTimeout(300);

const navIcons = await page.evaluate(() => {
  const rows = [...document.querySelectorAll('.shell-nav-item, .shell-subitem')].map((row) => {
    const svg = row.querySelector('svg');
    const box = svg?.getBoundingClientRect();
    return {
      label: row.textContent?.trim().slice(0, 28) ?? '',
      level: row.classList.contains('shell-subitem') ? 'child' : 'parent',
      width: box ? Number(box.width.toFixed(2)) : null,
      height: box ? Number(box.height.toFixed(2)) : null,
      strokeWidth: svg?.getAttribute('stroke-width') ?? null,
      viewBox: svg?.getAttribute('viewBox') ?? null,
    };
  });
  return {
    count: rows.length,
    widths: [...new Set(rows.map((row) => row.width))],
    heights: [...new Set(rows.map((row) => row.height))],
    strokeWidths: [...new Set(rows.map((row) => row.strokeWidth))],
    viewBoxes: [...new Set(rows.map((row) => row.viewBox))],
    rowsMissingSvg: rows.filter((row) => row.width === null).map((row) => `${row.level}:${row.label}`),
    token: getComputedStyle(document.documentElement).getPropertyValue('--nav-icon-size').trim(),
  };
});

const measureSidebar = () => page.evaluate(() => {
  const aside = document.querySelector('.shell-sidebar');
  const bubble = document.querySelector('.sidebar-collapse');
  if (!aside || !bubble) return null;
  const box = aside.getBoundingClientRect();
  const bubbleBox = bubble.getBoundingClientRect();
  return {
    width: Number(box.width.toFixed(2)),
    right: Number(box.right.toFixed(2)),
    bubbleCentreOffsetFromSidebarRight: Number(
      ((bubbleBox.left + bubbleBox.width / 2) - box.right).toFixed(2),
    ),
    bubbleBottomFromViewport: Number((window.innerHeight - bubbleBox.bottom).toFixed(2)),
    bubbleSize: Number(bubbleBox.width.toFixed(2)),
    tokenWidth: getComputedStyle(document.documentElement).getPropertyValue('--sidebar-width').trim(),
    tokenCollapsedWidth: getComputedStyle(document.documentElement)
      .getPropertyValue('--sidebar-width-collapsed').trim(),
  };
});

const sidebarExpanded = await measureSidebar();

const readHover = (selector) => page.evaluate((target) => {
  const node = document.querySelector(target);
  if (!node) return null;
  const style = getComputedStyle(node);
  return {
    background: style.backgroundColor,
    color: style.color,
    text: node.textContent?.trim().slice(0, 40) ?? '',
  };
}, selector);

const parentNavSelector = '.shell-nav-button';
const subitemSelector = '.shell-subitem';

const parentBefore = await readHover(parentNavSelector);
await page.locator(parentNavSelector).first().hover();
await page.waitForTimeout(120);
const parentHovered = await readHover(parentNavSelector);
await page.screenshot({ path: `${OUT}/dashboard-sidebar-hover.png`, fullPage: false });

await page.locator(subitemSelector).first().hover();
await page.waitForTimeout(120);
const subitemHovered = await readHover(subitemSelector);

// Neutral hover tokens must stay grey: only the sidebar switches to the accent.
const neutralHoverToken = await page.evaluate(() => getComputedStyle(document.documentElement)
  .getPropertyValue('--color-hover').trim());
const accentBlue = await page.evaluate(() => getComputedStyle(document.documentElement)
  .getPropertyValue('--color-blue').trim());

await page.mouse.move(960, 900);
await page.waitForTimeout(150);
await page.screenshot({ path: `${OUT}/dashboard-sidebar-expanded.png`, fullPage: false });

const casing = await page.evaluate(() => {
  const read = (selector) => {
    const node = document.querySelector(selector);
    if (!node) return null;
    const style = getComputedStyle(node);
    return {
      text: node.textContent?.trim().slice(0, 60) ?? '',
      textTransform: style.textTransform,
      letterSpacing: style.letterSpacing,
    };
  };
  return {
    breadcrumb: read('.shell-breadcrumb'),
    breadcrumbCurrent: read('.shell-breadcrumb-current'),
    eyebrow: read('.shell-heading p'),
    stateBadge: read('.shell-heading > span'),
    tab: read('.shell-tabs button'),
    primaryButton: read('.button-primary'),
    panelAction: read('.panel-action'),
    panelTitle: read('.shell-panel-header h2'),
    metricLabel: read('.dashboard-metric span'),
    subitemStatus: read('.shell-subitem-status'),
    sidebarFooter: read('.shell-sidebar-footer'),
    navLabel: read('.shell-nav-label'),
  };
});

const breadcrumbLink = page.locator('.shell-breadcrumb a').first();
const linkBefore = await breadcrumbLink.evaluate((node) => {
  const style = getComputedStyle(node);
  return { text: node.textContent, color: style.color, decoration: style.textDecorationLine };
});
await breadcrumbLink.hover();
await page.waitForTimeout(150);
const linkAfter = await breadcrumbLink.evaluate((node) => {
  const style = getComputedStyle(node);
  return { text: node.textContent, color: style.color, decoration: style.textDecorationLine };
});

// Collapse through the bubble and measure the rail.
await page.locator('.sidebar-collapse').click();
await page.waitForTimeout(400);
const sidebarCollapsed = await measureSidebar();
await page.screenshot({ path: `${OUT}/dashboard-sidebar-collapsed.png`, fullPage: false });

await page.goto(`${BASE}/clients`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.data-grid');
const clients = await page.evaluate(() => {
  const read = (selector) => {
    const node = document.querySelector(selector);
    if (!node) return null;
    const style = getComputedStyle(node);
    return { text: node.textContent?.trim().slice(0, 60) ?? '', textTransform: style.textTransform, letterSpacing: style.letterSpacing };
  };
  return {
    breadcrumb: read('.shell-breadcrumb'),
    tab: read('.shell-tabs button'),
    primaryButton: read('.button-primary'),
    secondaryButton: read('.button-secondary'),
    panelMeta: read('.panel-meta'),
    gridHeader: read('.data-grid th'),
  };
});
const clientsSidebar = await measureSidebar();

await page.goto(`${BASE}/access`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.access-card form, .access-card h1');
const access = await page.evaluate(() => {
  const button = document.querySelector('.access-card button');
  const style = button ? getComputedStyle(button) : null;
  return {
    heading: document.querySelector('h1')?.textContent?.trim() ?? null,
    button: button ? {
      text: button.textContent?.trim() ?? '',
      textTransform: style?.textTransform ?? null,
      letterSpacing: style?.letterSpacing ?? null,
      height: Number(button.getBoundingClientRect().height.toFixed(2)),
    } : null,
  };
});

const result = {
  base: BASE,
  navIcons,
  sidebarExpanded,
  sidebarCollapsed,
  clientsSidebar,
  hover: {
    parentBefore,
    parentHovered,
    subitemHovered,
    neutralHoverToken,
    accentBlue,
  },
  casing,
  breadcrumbHover: { before: linkBefore, after: linkAfter },
  clients,
  access,
};
await writeFile(`${OUT}/sentence-case.json`, JSON.stringify(result, null, 2));
console.log(JSON.stringify(result, null, 2));
await browser.close();
