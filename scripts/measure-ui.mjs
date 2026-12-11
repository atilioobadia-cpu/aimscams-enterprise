import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';

const BASE = process.env.BASE_URL ?? 'http://localhost:5173';
const OUT = 'ui-evidence';

function rgbToLuminance(value) {
  const numbers = value.match(/[\d.]+/g)?.slice(0, 3).map(Number) ?? [0, 0, 0];
  const [r, g, b] = numbers.map((channel) => {
    const c = channel / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(foreground, background) {
  const a = rgbToLuminance(foreground);
  const b = rgbToLuminance(background);
  const [light, dark] = a > b ? [a, b] : [b, a];
  return Number(((light + 0.05) / (dark + 0.05)).toFixed(2));
}

async function mockApi(page) {
  await page.route('**/api/auth/me', (route) => route.fulfill({
    json: { authenticated: true, userId: 'synthetic', name: 'Synthetic staff', email: 'staff@example.invalid' },
  }));
  await page.route('**/api/dashboard/members', (route) => route.fulfill({
    json: { totalMembers: '0', activeMembers: '0' },
  }));
  await page.route('**/api/auth/logout', (route) => route.fulfill({ status: 200 }));
}

async function expandAllGroups(page) {
  for (let i = 0; i < 30; i += 1) {
    const button = page.locator('.shell-nav-button[aria-expanded="false"]').first();
    if (!(await button.count())) break;
    await button.click();
  }
  await page.waitForTimeout(250);
}

async function sidebarSnapshot(page) {
  return page.evaluate(() => {
    const sidebar = document.querySelector('.shell-sidebar');
    const rect = sidebar?.getBoundingClientRect();
    const active = document.querySelector('.shell-nav-item.is-active .shell-nav-label')?.textContent?.trim() ?? null;
    const labels = [...document.querySelectorAll('.shell-nav-item .shell-nav-label, .shell-subitem-label')]
      .map((node) => node.textContent?.trim());
    const iconCount = document.querySelectorAll('.shell-nav-item .nav-icon svg, .shell-subitem .nav-icon svg').length;
    const bubble = document.querySelector('.sidebar-collapse')?.getBoundingClientRect();
    return {
      path: window.location.pathname,
      width: rect ? Number(rect.width.toFixed(2)) : null,
      right: rect ? Number(rect.right.toFixed(2)) : null,
      active,
      labels,
      iconCount,
      bubbleCenter: bubble ? Number((bubble.left + bubble.width / 2).toFixed(2)) : null,
      bubbleDelta: bubble && rect ? Number((bubble.left + bubble.width / 2 - rect.right).toFixed(2)) : null,
    };
  });
}

const browser = await chromium.launch({ channel: 'chromium' });
await mkdir(OUT, { recursive: true });

const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
await mockApi(page);
await page.goto(`${BASE}/dashboard`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.shell-sidebar');
await page.waitForTimeout(400);
await expandAllGroups(page);

const expanded = await page.evaluate(() => {
  const rect = (selector) => {
    const node = document.querySelector(selector);
    if (!node) return null;
    const box = node.getBoundingClientRect();
    return {
      x: Number(box.x.toFixed(2)), y: Number(box.y.toFixed(2)),
      width: Number(box.width.toFixed(2)), height: Number(box.height.toFixed(2)),
      right: Number(box.right.toFixed(2)), bottom: Number(box.bottom.toFixed(2)),
    };
  };
  const style = (selector) => {
    const node = document.querySelector(selector);
    return node ? getComputedStyle(node) : null;
  };
  const sidebar = document.querySelector('.shell-sidebar')?.getBoundingClientRect();
  const firstItem = document.querySelector('.shell-nav-item');
  const firstRect = firstItem?.getBoundingClientRect();
  const navList = document.querySelector('#shell-navigation > ul');
  const navListStyle = navList ? getComputedStyle(navList) : null;
  const itemStyle = firstItem ? getComputedStyle(firstItem) : null;
  const bubble = document.querySelector('.sidebar-collapse')?.getBoundingClientRect();
  const header = document.querySelector('.shell-header')?.getBoundingClientRect();
  const headerStyle = style('.shell-header');
  const panelHeader = document.querySelector('.shell-panel-header')?.getBoundingClientRect();
  const panelHeaderStyle = style('.shell-panel-header');
  const panelTitleStyle = style('.shell-panel-header h2');
  const tab = document.querySelector('.shell-tabs button')?.getBoundingClientRect();
  const tabStyle = style('.shell-tabs button');
  const metric = document.querySelector('.dashboard-metric')?.getBoundingClientRect();
  const metricStrong = style('.dashboard-metric strong');

  const icons = [...document.querySelectorAll('.shell-nav-item, .shell-subitem')].map((item) => {
    const isChild = item.classList.contains('shell-subitem');
    const svg = item.querySelector('.nav-icon svg');
    const label = item.querySelector('.shell-subitem-label, .shell-nav-label, .shell-sr-only')?.textContent?.trim() ?? '';
    if (!svg) return { label, level: isChild ? 'child' : 'parent', svg: false };
    const bounds = svg.getBoundingClientRect();
    let box = { width: null, height: null };
    try {
      const bbox = svg.getBBox();
      box = { width: Number(bbox.width.toFixed(2)), height: Number(bbox.height.toFixed(2)) };
    } catch { /* ignore */ }
    return {
      label,
      level: isChild ? 'child' : 'parent',
      svg: true,
      renderedWidth: Number(bounds.width.toFixed(2)),
      renderedHeight: Number(bounds.height.toFixed(2)),
      attrWidth: svg.getAttribute('width'),
      attrHeight: svg.getAttribute('height'),
      viewBox: svg.getAttribute('viewBox'),
      strokeWidth: svg.getAttribute('stroke-width'),
      bbox: box,
    };
  });

  const badges = [...document.querySelectorAll('.shell-subitem')].map((row) => {
    const badge = row.querySelector('.shell-subitem-status');
    const box = badge?.getBoundingClientRect();
    const rowBox = row.getBoundingClientRect();
    return {
      label: row.querySelector('.shell-subitem-label')?.textContent?.trim() ?? '',
      badgeRight: box ? Number(box.right.toFixed(2)) : null,
      sidebarRightGap: box && sidebar ? Number((sidebar.right - box.right).toFixed(2)) : null,
      rowHeight: Number(rowBox.height.toFixed(2)),
      badgeWhiteSpace: badge ? getComputedStyle(badge).whiteSpace : null,
      labelWhiteSpace: row.querySelector('.shell-subitem-label') ? getComputedStyle(row.querySelector('.shell-subitem-label')).whiteSpace : null,
      labelOverflow: row.querySelector('.shell-subitem-label') ? getComputedStyle(row.querySelector('.shell-subitem-label')).textOverflow : null,
    };
  });

  return {
    header: {
      rect: header ? { width: Number(header.width.toFixed(2)), height: Number(header.height.toFixed(2)) } : null,
      background: headerStyle?.backgroundColor ?? null,
      color: headerStyle?.color ?? null,
    },
    sidebar: {
      rect: sidebar ? {
        x: Number(sidebar.x.toFixed(2)), width: Number(sidebar.width.toFixed(2)),
        right: Number(sidebar.right.toFixed(2)), height: Number(sidebar.height.toFixed(2)),
      } : null,
      background: style('.shell-sidebar')?.backgroundColor ?? null,
    },
    navList: {
      paddingLeft: navListStyle?.paddingLeft ?? null,
      paddingTop: navListStyle?.paddingTop ?? null,
      marginTop: navListStyle?.marginTop ?? null,
    },
    firstItem: firstRect ? {
      x: Number(firstRect.x.toFixed(2)), width: Number(firstRect.width.toFixed(2)),
      height: Number(firstRect.height.toFixed(2)),
      paddingLeft: itemStyle?.paddingLeft ?? null,
      gapFromSidebarLeft: sidebar ? Number((firstRect.x - sidebar.x).toFixed(2)) : null,
      gapFromSidebarTop: sidebar ? Number((firstRect.y - sidebar.y).toFixed(2)) : null,
    } : null,
    bubble: bubble ? {
      width: Number(bubble.width.toFixed(2)), height: Number(bubble.height.toFixed(2)),
      centerX: Number((bubble.left + bubble.width / 2).toFixed(2)),
      centerDelta: sidebar ? Number((bubble.left + bubble.width / 2 - sidebar.right).toFixed(2)) : null,
      bottomFromViewport: Number((window.innerHeight - bubble.bottom).toFixed(2)),
      borderRadius: getComputedStyle(document.querySelector('.sidebar-collapse')).borderRadius,
      position: getComputedStyle(document.querySelector('.sidebar-collapse')).position,
      zIndex: getComputedStyle(document.querySelector('.sidebar-collapse')).zIndex,
    } : null,
    panel: {
      titleHeight: panelHeader ? Number(panelHeader.height.toFixed(2)) : null,
      titleBackground: panelHeaderStyle?.backgroundColor ?? null,
      titleColor: panelTitleStyle?.color ?? null,
      titleFontSize: panelTitleStyle?.fontSize ?? null,
      titleFontWeight: panelTitleStyle?.fontWeight ?? null,
    },
    tabs: tab ? { height: Number(tab.height.toFixed(2)), textTransform: tabStyle?.textTransform, fontSize: tabStyle?.fontSize } : null,
    metric: metric ? { height: Number(metric.height.toFixed(2)), valueFontSize: metricStrong?.fontSize } : null,
    tokens: {
      navIconSize: getComputedStyle(document.documentElement).getPropertyValue('--nav-icon-size').trim(),
      controlHeight: getComputedStyle(document.documentElement).getPropertyValue('--control-height').trim(),
      gridRowHeight: getComputedStyle(document.documentElement).getPropertyValue('--grid-row-height').trim(),
      gridHeaderHeight: getComputedStyle(document.documentElement).getPropertyValue('--grid-header-height').trim(),
      tabHeight: getComputedStyle(document.documentElement).getPropertyValue('--tab-height').trim(),
      buttonHeight: getComputedStyle(document.documentElement).getPropertyValue('--button-height').trim(),
    },
    colors: {
      pageBackground: getComputedStyle(document.querySelector('.shell-preview')).backgroundColor,
      sidebarBackground: getComputedStyle(document.querySelector('.shell-sidebar')).backgroundColor,
      surface: style('.shell-panel')?.backgroundColor ?? null,
      navText: style('.shell-nav-item:not(.is-active)')?.color ?? null,
      mutedText: style('.dashboard-notice p')?.color ?? null,
      activeBackground: style('.shell-nav-item.is-active')?.backgroundColor ?? null,
      activeColor: style('.shell-nav-item.is-active')?.color ?? null,
      body: getComputedStyle(document.body).color,
    },
    font: {
      bodyFamily: getComputedStyle(document.body).fontFamily,
      robotoLoaded: document.fonts.check('13px Roboto'),
    },
    icons,
    badges,
    badgesMinGap: badges.length ? Math.min(...badges.map((badge) => badge.sidebarRightGap ?? 999)) : null,
    documentScrollWidth: document.documentElement.scrollWidth,
    windowWidth: window.innerWidth,
  };
});

await page.screenshot({ path: `${OUT}/dashboard-1920-expanded.png`, fullPage: true });

// Collapsed state via the floating bubble.
await page.getByRole('button', { name: 'Collapse navigation' }).click();
await page.waitForTimeout(350);
const collapsed = await page.evaluate(() => {
  const sidebar = document.querySelector('.shell-sidebar').getBoundingClientRect();
  const bubble = document.querySelector('.sidebar-collapse').getBoundingClientRect();
  const item = document.querySelector('.shell-nav-item');
  const icon = item.querySelector('.nav-icon');
  const iconRect = icon.getBoundingClientRect();
  const itemRect = item.getBoundingClientRect();
  const label = item.querySelector('.shell-nav-label');
  return {
    width: Number(sidebar.width.toFixed(2)),
    right: Number(sidebar.right.toFixed(2)),
    bubbleCenter: Number((bubble.left + bubble.width / 2).toFixed(2)),
    bubbleDelta: Number((bubble.left + bubble.width / 2 - sidebar.right).toFixed(2)),
    iconCenter: Number((iconRect.left + iconRect.width / 2).toFixed(2)),
    itemCenter: Number((itemRect.left + itemRect.width / 2).toFixed(2)),
    labelDisplay: label ? getComputedStyle(label).display : null,
    submenuCount: document.querySelectorAll('.shell-submenu').length,
    navTitle: item.getAttribute('title'),
    scrollWidth: document.documentElement.scrollWidth,
    windowWidth: window.innerWidth,
    bubbleLabel: document.querySelector('.sidebar-collapse')?.getAttribute('aria-label'),
  };
});
await page.screenshot({ path: `${OUT}/dashboard-1920-collapsed.png` });

// Keyboard operation: focus the bubble and press Enter.
await page.locator('.sidebar-collapse').focus();
await page.keyboard.press('Enter');
await page.waitForTimeout(350);
const keyboard = await page.evaluate(() => ({
  width: Number(document.querySelector('.shell-sidebar').getBoundingClientRect().width.toFixed(2)),
  activeElement: document.activeElement?.getAttribute('aria-label'),
  expanded: document.querySelector('.sidebar-collapse')?.getAttribute('aria-expanded'),
}));

// Profile menu (dropdown) measurements.
await page.getByLabel('Account menu for Synthetic staff').click();
const menu = await page.evaluate(() => {
  const menuNode = document.querySelector('.shell-profile-menu');
  const item = menuNode?.querySelector('button, a');
  const menuBox = menuNode?.getBoundingClientRect();
  const itemBox = item?.getBoundingClientRect();
  return {
    width: menuBox ? Number(menuBox.width.toFixed(2)) : null,
    background: menuNode ? getComputedStyle(menuNode).backgroundColor : null,
    shadow: menuNode ? getComputedStyle(menuNode).boxShadow : null,
    itemHeight: itemBox ? Number(itemBox.height.toFixed(2)) : null,
    itemFontSize: item ? getComputedStyle(item).fontSize : null,
  };
});
await page.keyboard.press('Escape');

// Route-to-route sidebar identity.
const routes = [];
for (const path of ['/', '/dashboard', '/clients']) {
  await page.goto(`${BASE}${path}`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.shell-sidebar');
  await page.waitForTimeout(250);
  routes.push(await sidebarSnapshot(page));
}
await page.screenshot({ path: `${OUT}/clients-1920.png`, fullPage: true });

// Clients grid measurements (390px wide viewport is irrelevant; 1920 here).
await page.goto(`${BASE}/clients`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.data-grid');
const grid = await page.evaluate(() => {
  const header = document.querySelector('.data-grid th')?.getBoundingClientRect();
  const headerStyle = getComputedStyle(document.querySelector('.data-grid th'));
  const input = document.querySelector('.grid-filters .input')?.getBoundingClientRect();
  const inputStyle = getComputedStyle(document.querySelector('.grid-filters .input'));
  const primary = document.querySelector('.button-primary')?.getBoundingClientRect();
  const primaryStyle = getComputedStyle(document.querySelector('.button-primary'));
  const secondary = document.querySelector('.button-secondary')?.getBoundingClientRect();
  const tabs = document.querySelector('.shell-tabs button')?.getBoundingClientRect();
  const panelHeader = document.querySelector('.shell-panel-header')?.getBoundingClientRect();
  return {
    gridHeaderHeight: header ? Number(header.height.toFixed(2)) : null,
    gridHeaderBackground: headerStyle.backgroundColor,
    gridHeaderFontSize: headerStyle.fontSize,
    inputHeight: input ? Number(input.height.toFixed(2)) : null,
    inputBackground: inputStyle.backgroundColor,
    inputBorder: inputStyle.borderTopColor,
    primaryHeight: primary ? Number(primary.height.toFixed(2)) : null,
    primaryTextTransform: primaryStyle.textTransform,
    primaryLetterSpacing: primaryStyle.letterSpacing,
    primaryBackground: primaryStyle.backgroundColor,
    secondaryHeight: secondary ? Number(secondary.height.toFixed(2)) : null,
    tabHeight: tabs ? Number(tabs.height.toFixed(2)) : null,
    panelTitleHeight: panelHeader ? Number(panelHeader.height.toFixed(2)) : null,
    declaredRowHeight: getComputedStyle(document.documentElement).getPropertyValue('--grid-row-height').trim(),
    emptyRowHeight: Number(document.querySelector('.data-grid td')?.getBoundingClientRect().height.toFixed(2)),
    documentScrollWidth: document.documentElement.scrollWidth,
    windowWidth: window.innerWidth,
  };
});
await page.screenshot({ path: `${OUT}/clients-1366.png`, fullPage: true });

// Screenshots at the three requested widths, expanded and collapsed.
const shots = [];
for (const width of [1920, 1366, 1024]) {
  const shotPage = await browser.newPage({ viewport: { width, height: 900 } });
  await mockApi(shotPage);
  await shotPage.goto(`${BASE}/dashboard`, { waitUntil: 'domcontentloaded' });
  await shotPage.waitForSelector('.shell-sidebar');
  await shotPage.waitForTimeout(300);
  await shotPage.screenshot({ path: `${OUT}/dashboard-${width}-expanded.png`, fullPage: true });
  if (await shotPage.getByRole('button', { name: 'Collapse navigation' }).isVisible()) {
    await shotPage.getByRole('button', { name: 'Collapse navigation' }).click();
    await shotPage.waitForTimeout(300);
  }
  await shotPage.screenshot({ path: `${OUT}/dashboard-${width}-collapsed.png`, fullPage: true });
  const overflow = await shotPage.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  shots.push({ width, overflow });
  await shotPage.close();
}

const contrastChecks = {
  bodyOnPage: contrast(expanded.colors.body, expanded.colors.pageBackground),
  mutedOnSurface: contrast(expanded.colors.mutedText, expanded.colors.surface),
  navOnSidebar: contrast(expanded.colors.navText, expanded.colors.sidebarBackground),
  activeOnBlue: contrast(expanded.colors.activeColor, expanded.colors.activeBackground),
  headerInkOnBlue: contrast(expanded.header.color, expanded.header.background),
  panelTitleOnBlue: contrast(expanded.panel.titleColor, expanded.panel.titleBackground),
  gridHeaderOnSurface: contrast(grid.gridHeaderBackground === '' ? '#000' : 'rgb(245,245,245)', grid.gridHeaderBackground),
};

const report = {
  base: BASE,
  expanded,
  collapsed,
  keyboard,
  menu,
  routes,
  grid,
  shots,
  contrastChecks,
};
await writeFile(`${OUT}/measurements.json`, JSON.stringify(report, null, 2));

console.log(JSON.stringify({
  header: expanded.header,
  sidebar: expanded.sidebar,
  navList: expanded.navList,
  firstItem: expanded.firstItem,
  bubble: expanded.bubble,
  iconRows: expanded.icons,
  iconSizeSet: [...new Set(expanded.icons.map((icon) => `${icon.renderedWidth}x${icon.renderedHeight} viewBox=${icon.viewBox} stroke=${icon.strokeWidth}`))],
  badgesMinGap: expanded.badgesMinGap,
  badges: expanded.badges,
  panel: expanded.panel,
  tabs: expanded.tabs,
  collapsed,
  keyboard,
  menu,
  routes,
  grid,
  shots,
  contrastChecks,
  tokens: expanded.tokens,
  font: expanded.font,
  documentScrollWidth: expanded.documentScrollWidth,
  windowWidth: expanded.windowWidth,
}, null, 2));

await browser.close();
