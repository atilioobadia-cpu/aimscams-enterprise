import { chromium } from '@playwright/test';

const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:4178';

const browser = await chromium.launch({ channel: 'chromium' });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
await page.route('**/api/auth/me', (route) => route.fulfill({ json: { authenticated: false } }));
await page.route('**/api/dashboard/members', (route) => route.fulfill({
  json: { totalMembers: '0', activeMembers: '0' },
}));
await page.goto(`${BASE}/dashboard`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.shell-sidebar');
await page.waitForTimeout(300);

// Expand every group so child rows are measurable.
for (let i = 0; i < 30; i += 1) {
  const button = page.locator('.shell-nav-button[aria-expanded="false"]').first();
  if (!(await button.count())) break;
  await button.click();
}
await page.waitForTimeout(300);

const before = await page.evaluate(() => {
  const box = (node) => {
    const rect = node.getBoundingClientRect();
    return {
      x: Number(rect.x.toFixed(2)), y: Number(rect.y.toFixed(2)),
      width: Number(rect.width.toFixed(2)), height: Number(rect.height.toFixed(2)),
      right: Number(rect.right.toFixed(2)),
    };
  };
  const sidebar = document.querySelector('.shell-sidebar');
  const sidebarBox = box(sidebar);
  const navList = document.querySelector('#shell-navigation > ul');
  const firstItem = document.querySelector('.shell-nav-item');
  const title = document.querySelector('.shell-sidebar-title');
  const bubble = document.querySelector('.sidebar-collapse');
  const iconRows = [...document.querySelectorAll('.shell-nav-item, .shell-subitem')].map((row) => {
    const svg = row.querySelector('svg');
    const icon = row.querySelector('.shell-nav-icon');
    const label = row.querySelector('.shell-nav-label, .shell-subitem-label, .shell-sr-only')?.textContent?.trim()
      ?? row.textContent?.trim().slice(0, 30) ?? '';
    return {
      label,
      level: row.classList.contains('shell-subitem') ? 'child' : 'parent',
      hasIcon: Boolean(svg),
      iconBox: icon ? box(icon) : null,
      svgBox: svg ? box(svg) : null,
      viewBox: svg ? svg.getAttribute('viewBox') : null,
      strokeWidth: svg ? svg.getAttribute('stroke-width') : null,
    };
  });
  const badges = [...document.querySelectorAll('.shell-subitem')].map((row) => {
    const badge = row.querySelector('.shell-subitem-status');
    return {
      label: row.textContent?.trim().slice(0, 20) ?? '',
      gapToSidebarRight: badge ? Number((sidebarBox.right - badge.getBoundingClientRect().right).toFixed(2)) : null,
    };
  });
  const panelHeader = document.querySelector('.shell-panel-header');
  const panelTitle = document.querySelector('.shell-panel-header h2');
  const tab = document.querySelector('.shell-tabs button');
  return {
    sidebar: sidebarBox,
    navListPaddingLeft: navList ? getComputedStyle(navList).paddingLeft : null,
    firstItem: firstItem ? { ...box(firstItem), paddingLeft: getComputedStyle(firstItem).paddingLeft } : null,
    firstItemOffsetFromSidebar: firstItem ? Number((firstItem.getBoundingClientRect().x - sidebarBox.x).toFixed(2)) : null,
    navigationTitleRow: title ? { present: true, height: Number(title.getBoundingClientRect().height.toFixed(2)) } : { present: false },
    bubble: bubble
      ? { present: true, ...box(bubble) }
      : { present: false },
    iconRows,
    iconSizes: [...new Set(iconRows.map((row) => `${row.svgBox?.width}x${row.svgBox?.height}`))],
    iconSizeByLevel: {
      parent: [...new Set(iconRows.filter((row) => row.level === 'parent').map((row) => `${row.svgBox?.width}x${row.svgBox?.height}`))],
      child: [...new Set(iconRows.filter((row) => row.level === 'child').map((row) => `${row.svgBox?.width}x${row.svgBox?.height}`))],
    },
    rowsWithoutIcon: iconRows.filter((row) => !row.hasIcon).map((row) => `${row.level}:${row.label}`),
    badgesMinGap: badges.length ? Math.min(...badges.map((item) => item.gapToSidebarRight ?? 999)) : null,
    panelTitle: panelHeader ? {
      height: Number(panelHeader.getBoundingClientRect().height.toFixed(2)),
      background: getComputedStyle(panelHeader).backgroundColor,
      color: getComputedStyle(panelHeader).color,
      fontSize: panelTitle ? getComputedStyle(panelTitle).fontSize : null,
      fontWeight: panelTitle ? getComputedStyle(panelTitle).fontWeight : null,
    } : null,
    tab: tab ? { height: Number(tab.getBoundingClientRect().height.toFixed(2)) } : null,
    header: (() => {
      const header = document.querySelector('.shell-header');
      if (!header) return null;
      return {
        height: Number(header.getBoundingClientRect().height.toFixed(2)),
        background: getComputedStyle(header).backgroundColor,
      };
    })(),
  };
});

await page.goto(`${BASE}/clients`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.data-grid').catch(() => {});
const clients = await page.evaluate(() => {
  const header = document.querySelector('.data-grid th, table th');
  const primary = document.querySelector('.button-primary, .shell-heading button');
  return {
    gridHeaderHeight: header ? Number(header.getBoundingClientRect().height.toFixed(2)) : null,
    primaryHeight: primary ? Number(primary.getBoundingClientRect().height.toFixed(2)) : null,
    hasSidebar: Boolean(document.querySelector('.shell-sidebar')),
  };
});

console.log(JSON.stringify({ base: BASE, before, clients }, null, 2));
await browser.close();
