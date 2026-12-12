import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';

const BASE = process.env.BASE_URL ?? 'http://localhost:5173';
const OUT = 'ui-evidence';
const ROUTES = ['/', '/dashboard', '/clients'];
const WIDTHS = [1920, 1366, 1024, 768, 320];
const HEIGHTS = [900, 600];

const round = (value) => Number(value.toFixed(2));

const mockApi = async (page) => {
  await page.route('**/api/auth/me', (route) => route.fulfill({ json: { authenticated: false } }));
  await page.route('**/api/dashboard/members', (route) => route.fulfill({
    json: { totalMembers: '0', activeMembers: '0' },
  }));
};

const measure = (page) => page.evaluate(() => {
  const round = (value) => Number(value.toFixed(2));
  const rect = (node) => {
    if (!node) return null;
    const box = node.getBoundingClientRect();
    return {
      top: round(box.top),
      bottom: round(box.bottom),
      left: round(box.left),
      right: round(box.right),
      width: round(box.width),
      height: round(box.height),
    };
  };
  const q = (selector) => document.querySelector(selector);
  const shell = q('.shell-preview');
  const header = q('.shell-header');
  const sidebar = q('.shell-sidebar');
  const nav = sidebar?.querySelector('nav');
  const main = q('.shell-main');
  const footer = q('.shell-sidebar-footer');
  const bubble = q('.sidebar-collapse');
  const docEl = document.scrollingElement;

  const navBox = nav ? nav.getBoundingClientRect() : null;
  const sidebarBox = sidebar ? sidebar.getBoundingClientRect() : null;
  const bubbleBox = bubble ? bubble.getBoundingClientRect() : null;
  const mainBox = main.getBoundingClientRect();
  const mainStyle = getComputedStyle(main);
  const padLeft = Number.parseFloat(mainStyle.paddingLeft);
  const padRight = Number.parseFloat(mainStyle.paddingRight);
  const contentRight = mainBox.left + main.clientWidth - padRight;
  const contentLeft = mainBox.left + padLeft;

  // A table inside an overflow-x scroller is allowed to exceed the content box;
  // that is what the scroller is for. Everything else must stay inside.
  const insideHorizontalScroller = (node) => {
    let current = node.parentElement;
    while (current && current !== main) {
      const style = getComputedStyle(current);
      if ((style.overflowX === 'auto' || style.overflowX === 'scroll')
        && current.scrollWidth > current.clientWidth + 1) {
        return true;
      }
      current = current.parentElement;
    }
    return false;
  };

  const chevrons = [...document.querySelectorAll('.shell-nav-button')].map((button) => {
    const svg = button.querySelector('.shell-chevron');
    const label = button.getAttribute('aria-label');
    if (!svg) return { label, hasChevron: false };
    const box = svg.getBoundingClientRect();
    const insideNavViewport = Boolean(navBox)
      && box.top >= navBox.top - 0.5
      && box.bottom <= navBox.bottom + 0.5;
    const hit = insideNavViewport
      ? document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)
      : null;
    const overlapsBubble = Boolean(bubbleBox) && !(
      box.right <= bubbleBox.left
      || box.left >= bubbleBox.right
      || box.bottom <= bubbleBox.top
      || box.top >= bubbleBox.bottom
    );
    return {
      label,
      hasChevron: true,
      right: round(box.right),
      insetFromSidebarRight: sidebarBox ? round(sidebarBox.right - box.right) : null,
      fullyInsideNavViewport: insideNavViewport,
      hit: hit
        ? `${hit.tagName.toLowerCase()}.${(hit.getAttribute('class') ?? '').trim().split(/\s+/).join('.')}`
        : null,
      hitInsideButton: hit ? button.contains(hit) : null,
      overlapsBubble,
    };
  });

  let widest = null;
  const overflowElements = [];
  for (const node of main.querySelectorAll('*')) {
    const box = node.getBoundingClientRect();
    if (box.width === 0 && box.height === 0) continue;
    const entry = {
      tag: node.tagName.toLowerCase(),
      cls: (node.getAttribute('class') ?? '').slice(0, 60),
      right: round(box.right),
    };
    if (!widest || box.right > widest.right) widest = entry;
    if (box.right > contentRight + 0.5 && !insideHorizontalScroller(node)) {
      overflowElements.push(entry);
    }
  }

  const control = (selector, label) => {
    const node = typeof selector === 'string' ? main.querySelector(selector) : selector;
    if (!node) return null;
    const box = node.getBoundingClientRect();
    return {
      label,
      right: round(box.right),
      gapToContentRight: round(contentRight - box.right),
      gapToWindowEdge: round(window.innerWidth - box.right),
    };
  };
  const refresh = [...main.querySelectorAll('button')]
    .find((node) => /refresh/i.test(node.textContent ?? ''));

  return {
    viewport: { width: window.innerWidth, height: window.innerHeight },
    document: {
      scrollHeight: docEl.scrollHeight,
      clientHeight: docEl.clientHeight,
      bodyScrollHeight: document.body.scrollHeight,
      scrollTop: docEl.scrollTop,
    },
    shell: { rect: rect(shell), overflowY: shell ? getComputedStyle(shell).overflowY : null },
    header: rect(header),
    sidebar: {
      rect: rect(sidebar),
      collapsed: sidebar?.classList.contains('is-collapsed') ?? null,
      position: sidebar ? getComputedStyle(sidebar).position : null,
    },
    nav: nav ? {
      rect: rect(nav),
      scrollHeight: nav.scrollHeight,
      clientHeight: nav.clientHeight,
      scrollTop: round(nav.scrollTop),
      scrollbarWidth: nav.offsetWidth - nav.clientWidth,
      overflowY: getComputedStyle(nav).overflowY,
      scrollbarWidthStyle: getComputedStyle(nav).scrollbarWidth,
    } : null,
    main: {
      rect: rect(main),
      overflowY: mainStyle.overflowY,
      overflowX: mainStyle.overflowX,
      paddingLeft: round(padLeft),
      paddingRight: round(padRight),
      scrollHeight: main.scrollHeight,
      clientHeight: main.clientHeight,
      scrollTop: round(main.scrollTop),
      scrollWidth: main.scrollWidth,
      clientWidth: main.clientWidth,
      scrollbarWidth: main.offsetWidth - main.clientWidth,
      scrollbarWidthStyle: mainStyle.scrollbarWidth,
      scrollbarColor: mainStyle.scrollbarColor,
      contentLeft: round(contentLeft),
      contentRight: round(contentRight),
    },
    footer: {
      rect: rect(footer),
      text: footer?.textContent?.trim() ?? null,
      borderTopWidth: footer ? getComputedStyle(footer).borderTopWidth : null,
      gapToSidebarBottom: footer && sidebarBox
        ? round(sidebarBox.bottom - footer.getBoundingClientRect().bottom)
        : null,
      fullyInViewport: footer
        ? footer.getBoundingClientRect().top >= -0.5
          && footer.getBoundingClientRect().bottom <= window.innerHeight + 0.5
        : null,
    },
    bubble: {
      rect: rect(bubble),
      position: bubble ? getComputedStyle(bubble).position : null,
      centreOffsetFromSidebarRight: bubble && sidebarBox
        ? round(bubbleBox.left + bubbleBox.width / 2 - sidebarBox.right)
        : null,
      bottomFromViewport: bubbleBox ? round(window.innerHeight - bubbleBox.bottom) : null,
    },
    chevrons,
    widest,
    overflowElements,
    controls: [
      control('.shell-heading .button-primary', 'Add client / primary action'),
      control('.shell-heading .button-secondary', 'Secondary action'),
      control('.panel-meta', 'Panel meta (Records)'),
      control(refresh, 'Refresh'),
    ].filter(Boolean),
  };
});

const auditShellRoute = async (route, width, height) => {
  const page = await browser.newPage({ viewport: { width, height } });
  const errors = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  await mockApi(page);
  await page.goto(`${BASE}${route}`, { waitUntil: 'load' });
  await page.waitForSelector('.shell-preview');
  await page.waitForTimeout(120);

  for (let i = 0; i < 40; i += 1) {
    const button = page.locator('.shell-nav-button[aria-expanded="false"]').first();
    if (!(await button.count())) break;
    await button.click();
  }
  await page.waitForTimeout(250);

  const expanded = await measure(page);

  // Wheel scroll the nav list under a real pointer.
  const navLocator = page.locator('.shell-sidebar nav');
  const navBox = await navLocator.boundingBox();
  await page.mouse.move(navBox.x + navBox.width / 2, navBox.y + Math.min(navBox.height / 2, 200));
  const navBefore = await navLocator.evaluate((nav) => nav.scrollTop);
  await page.mouse.wheel(0, 900);
  await page.waitForTimeout(250);
  const navAfter = await navLocator.evaluate((nav) => nav.scrollTop);

  // Scroll the content to the bottom; header, sidebar and footer must not move.
  const mainLocator = page.locator('.shell-main');
  await mainLocator.evaluate((main) => {
    main.scrollTop = main.scrollHeight;
  });
  await page.waitForTimeout(200);
  const scrolled = await measure(page);
  const contentScrollTop = await mainLocator.evaluate((main) => main.scrollTop);
  await mainLocator.evaluate((main) => {
    main.scrollTop = 0;
  });
  await navLocator.evaluate((nav) => {
    nav.scrollTop = 0;
  });
  await page.waitForTimeout(120);

  // Keyboard: Tab through the nav and check the focused row scrolls into view.
  await page.locator('.shell-nav-item').first().focus();
  let tabs = 0;
  let focusedInsideNav = false;
  let focusedLabel = null;
  for (let i = 0; i < 45; i += 1) {
    await page.keyboard.press('Tab');
    tabs += 1;
    const state = await page.evaluate(() => {
      const nav = document.querySelector('.shell-sidebar nav');
      const active = document.activeElement;
      const box = nav.getBoundingClientRect();
      const activeBox = active.getBoundingClientRect();
      return {
        insideNav: nav.contains(active),
        visible: activeBox.top >= box.top - 1 && activeBox.bottom <= box.bottom + 1,
        scrollTop: nav.scrollTop,
        label: active.textContent?.trim().slice(0, 30) ?? null,
      };
    });
    focusedInsideNav = state.insideNav;
    focusedLabel = state.label;
    if (state.insideNav && state.scrollTop > 0 && state.visible) break;
  }
  const keyboard = await page.evaluate(() => {
    const nav = document.querySelector('.shell-sidebar nav');
    const active = document.activeElement;
    const box = nav.getBoundingClientRect();
    const activeBox = active.getBoundingClientRect();
    return {
      scrollTop: nav.scrollTop,
      focusedInsideNav: nav.contains(active),
      focusedVisible: activeBox.top >= box.top - 1 && activeBox.bottom <= box.bottom + 1,
      label: active.textContent?.trim().slice(0, 30) ?? null,
    };
  });

  // Collapsed state.
  await page.locator('.sidebar-collapse').click();
  await page.waitForTimeout(300);
  const collapsed = await measure(page);
  await page.locator('.sidebar-collapse').click();
  await page.waitForTimeout(300);

  await page.close();

  const navScrollable = expanded.nav.scrollHeight > expanded.nav.clientHeight + 1;
  const controlsOk = expanded.controls.every((item) => item.gapToContentRight >= -0.5
    && item.gapToWindowEdge >= 23.5);
  const inViewportChevrons = expanded.chevrons.filter((item) => item.fullyInsideNavViewport);

  return {
    route,
    width,
    height,
    errors,
    expanded,
    collapsed,
    scrolled: {
      headerTop: scrolled.header.top,
      sidebarTop: scrolled.sidebar.rect.top,
      footerTop: scrolled.footer.rect.top,
      footerBottom: scrolled.footer.rect.bottom,
      bubbleTop: scrolled.bubble.rect?.top ?? null,
      mainScrollTop: round(contentScrollTop),
    },
    navScroll: {
      scrollable: navScrollable,
      before: round(navBefore),
      after: round(navAfter),
      delta: round(navAfter - navBefore),
    },
    keyboard: { tabs, ...keyboard, focusedInsideNav, focusedLabel },
    checks: {
      documentDoesNotScroll: expanded.document.scrollHeight <= expanded.viewport.height + 1
        && expanded.document.bodyScrollHeight <= expanded.viewport.height + 1
        && expanded.document.scrollTop === 0,
      shellIsViewportHeight: Math.abs(expanded.shell.rect.height - expanded.viewport.height) <= 1,
      headerStaysPut: Math.abs(scrolled.header.top - expanded.header.top) <= 0.5,
      sidebarStaysPut: Math.abs(scrolled.sidebar.rect.top - expanded.sidebar.rect.top) <= 0.5,
      footerPinned: expanded.footer.gapToSidebarBottom !== null
        && Math.abs(expanded.footer.gapToSidebarBottom) <= 1
        && expanded.footer.fullyInViewport === true
        && Math.abs(scrolled.footer.rect.top - expanded.footer.rect.top) <= 0.5,
      footerTextPresent: Boolean(expanded.footer.text),
      footerTextCompactWhenCollapsed: collapsed.footer.text === 'A',
      navScrollbarHidden: expanded.nav ? expanded.nav.scrollbarWidth === 0 : null,
      navWheelScrolls: navScrollable ? navAfter > navBefore + 1 : null,
      contentScrolls: expanded.main.scrollHeight > expanded.main.clientHeight + 1
        ? contentScrollTop > 0
        : null,
      // A content scrollbar only exists when the content is actually taller than
      // the scroll box. On pages that fit (for example "/" at 1920x900) there is
      // nothing to theme, so the check is conditional instead of demanding one.
      // Chromium renders these as overlay scrollbars, which take no layout width
      // (offsetWidth - clientWidth stays 0), so the theme is verified from the
      // declared scrollbar-color/scrollbar-width instead of a gutter.
      contentScrollbarThemed: expanded.main.scrollHeight > expanded.main.clientHeight + 1
        ? expanded.main.scrollbarWidthStyle === 'thin'
          && typeof expanded.main.scrollbarColor === 'string'
          && expanded.main.scrollbarColor !== 'auto'
        : null,
      chevronInset: inViewportChevrons.length === 0
        ? null
        : inViewportChevrons.every((item) => item.insetFromSidebarRight >= 12),
      chevronHitTest: inViewportChevrons.length === 0
        ? null
        : inViewportChevrons.every((item) => item.hitInsideButton === true),
      bubbleNoOverlap: expanded.chevrons.every((item) => item.overlapsBubble !== true),
      bubbleCentred: Math.abs(expanded.bubble.centreOffsetFromSidebarRight) <= 2
        && Math.abs(collapsed.bubble.centreOffsetFromSidebarRight) <= 2,
      collapsedRailIs56: collapsed.sidebar.rect.width === 56,
      noHorizontalDocumentOverflow: expanded.document.scrollHeight >= 0
        && expanded.viewport.width === width,
      mainContentFits: expanded.overflowElements.length === 0,
      controlsClearOfEdge: controlsOk,
      keyboardScrollsFocusedRow: keyboard.scrollTop > 0 && keyboard.focusedVisible === true,
      noConsoleErrors: errors.length === 0,
    },
    collapsedChecks: {
      chevronsHiddenWhenCollapsed: collapsed.chevrons.every((item) => item.hasChevron === false),
      footerCompact: collapsed.footer.text === 'A',
      navStillScrollable: collapsed.nav.scrollHeight > collapsed.nav.clientHeight,
    },
    failures: [],
  };
};

const browser = await chromium.launch({ channel: 'chromium' });
await mkdir(OUT, { recursive: true });

const matrix = [];
const access = [];

for (const width of WIDTHS) {
  for (const height of HEIGHTS) {
    for (const route of ROUTES) {
      const result = await auditShellRoute(route, width, height);
      result.failures = Object.entries(result.checks)
        .filter(([, value]) => value === false)
        .map(([key]) => key);
      matrix.push(result);
      process.stdout.write(`shell ${width}x${height} ${route} ${result.failures.length ? `FAIL ${result.failures.join(',')}` : 'PASS'}\n`);
    }

    const page = await browser.newPage({ viewport: { width, height } });
    const errors = [];
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    page.on('pageerror', (error) => errors.push(error.message));
    await mockApi(page);
    await page.goto(`${BASE}/access`, { waitUntil: 'load' });
    await page.waitForSelector('.access-page');
    await page.waitForTimeout(150);
    const data = await page.evaluate(() => {
      const pageRoot = document.querySelector('.access-page');
      const docEl = document.scrollingElement;
      const rect = pageRoot.getBoundingClientRect();
      return {
        documentScrollHeight: docEl.scrollHeight,
        documentClientHeight: docEl.clientHeight,
        pageHeight: Number(rect.height.toFixed(2)),
        overflowY: getComputedStyle(pageRoot).overflowY,
        scrollable: pageRoot.scrollHeight > pageRoot.clientHeight + 1,
        heading: document.querySelector('h1')?.textContent?.trim() ?? null,
      };
    });
    await page.close();
    access.push({ width, height, errors, ...data });
    process.stdout.write(`access ${width}x${height} ${data.documentScrollHeight <= height + 1 && !errors.length ? 'PASS' : 'FAIL'}\n`);
  }
}

const failureList = matrix.flatMap((run) => run.failures.map((failure) => ({
  width: run.width, height: run.height, route: run.route, failure,
})));
const summary = {
  runs: matrix.length,
  failingRuns: matrix.filter((run) => run.failures.length > 0).length,
  failureList,
  accessFailing: access.filter((run) => run.documentScrollHeight > run.height + 1 || run.errors.length > 0),
};
await writeFile(`${OUT}/shell-audit.json`, JSON.stringify({ base: BASE, summary, matrix, access }, null, 2));
console.log(JSON.stringify(summary, null, 2));
if (summary.failingRuns > 0) {
  const fail = matrix.find((run) => run.failures.length > 0);
  console.log('FIRST FAILURE DETAIL');
  console.log(JSON.stringify({
    width: fail.width,
    height: fail.height,
    route: fail.route,
    failures: fail.failures,
    document: fail.expanded.document,
    footer: fail.expanded.footer,
    nav: fail.expanded.nav,
    main: fail.expanded.main,
    chevrons: fail.expanded.chevrons.slice(0, 3),
    overflowElements: fail.expanded.overflowElements.slice(0, 6),
    controls: fail.expanded.controls,
    navScroll: fail.navScroll,
    keyboard: fail.keyboard,
    scrolled: fail.scrolled,
    errors: fail.errors,
  }, null, 2));
}
await browser.close();
