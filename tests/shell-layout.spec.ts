import { expect, test, type Page } from '@playwright/test';
import { mockSignedIn } from './helpers/session';

const ROUTES = ['/dashboard', '/clients'] as const;

async function mockApi(page: Page) {
  await mockSignedIn(page);
}

async function openShell(page: Page, route: string) {
  await mockApi(page);
  await page.goto(route);
  await expect(page.locator('.shell-preview')).toBeVisible();
  const mobileToggle = page.locator('.shell-mobile-nav-toggle');
  if (await mobileToggle.isVisible()) await mobileToggle.click();
  else {
    const expand = page.locator('.sidebar-collapse-inline');
    if (await expand.getAttribute('aria-label') === 'Expand navigation') await expand.click();
  }
}

test('navigation keeps the shell mounted and supports browser history', async ({ page }) => {
  await openShell(page, '/dashboard');
  await page.getByRole('button', { name: 'Accounts', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Accounts', exact: true })).toHaveAttribute('aria-expanded', 'true');
  let documentRequests = 0;
  page.on('request', (request) => {
    if (request.isNavigationRequest() && request.frame() === page.mainFrame()) documentRequests += 1;
  });
  await page.getByRole('link', { name: 'Client', exact: true }).click();
  await expect(page).toHaveURL(/\/clients$/);
  await expect(page.getByRole('heading', { name: 'Clients', level: 1 })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Accounts', exact: true })).toHaveAttribute('aria-expanded', 'true');
  await page.goBack();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();
  expect(documentRequests).toBe(0);
});

test('sidebar profile shows the user name and surname', async ({ page }) => {
  await mockSignedIn(page, { fullName: 'Atilio Middle Obadia' });
  await page.goto('/dashboard');

  await expect(page.locator('.shell-sidebar-profile-trigger')).toHaveAttribute('aria-label', /^Account menu for Atilio obadia$/i);
});

async function expandGroups(page: Page) {
  for (let i = 0; i < 40; i += 1) {
    const button = page.locator('.shell-nav-button[aria-expanded="false"]').first();
    if ((await button.count()) === 0) return;
    await button.click();
  }
  throw new Error('Navigation groups did not finish expanding.');
}

function readLayout(page: Page) {
  return page.evaluate(() => {
    const round = (value: number) => Math.round(value * 100) / 100;
    const box = (node: Element) => {
      const rect = node.getBoundingClientRect();
      return {
        top: round(rect.top),
        bottom: round(rect.bottom),
        left: round(rect.left),
        right: round(rect.right),
        width: round(rect.width),
        height: round(rect.height),
      };
    };
    const shell = document.querySelector('.shell-preview');
    const sidebar = document.querySelector('.shell-sidebar');
    const brand = document.querySelector('.shell-sidebar-brand');
    const navigation = document.querySelector('.shell-sidebar-navigation');
    const nav = document.querySelector('.shell-sidebar nav');
    const main = document.querySelector('.shell-main');
    const footer = document.querySelector('.shell-sidebar-footer');
    const bubble = document.querySelector('.sidebar-collapse-inline');
    if (!shell || !sidebar || !brand || !navigation || !nav || !main || !footer || !bubble) {
      throw new Error('Shell markup is incomplete.');
    }
    const brandLogo = brand.querySelector('img');
    const doc = document.scrollingElement ?? document.documentElement;
    const mainStyle = getComputedStyle(main);
    const sidebarBox = sidebar.getBoundingClientRect();
    const bubbleBox = bubble.getBoundingClientRect();
    const contentRight = main.getBoundingClientRect().left
      + main.clientWidth
      - Number.parseFloat(mainStyle.paddingRight);

    // Content inside an overflow-x scroller is allowed to be wider than the page;
    // everything else must stay inside the content box.
    const insideHorizontalScroller = (node: Element) => {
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

    const overflowElements = [...main.querySelectorAll('*')]
      .filter((node) => {
        const rect = node.getBoundingClientRect();
        if (rect.width === 0 && rect.height === 0) return false;
        return rect.right > contentRight + 0.5 && !insideHorizontalScroller(node);
      })
      .map((node) => `${node.tagName.toLowerCase()}.${node.getAttribute('class') ?? ''}`);

    const chevrons = [...document.querySelectorAll('.shell-nav-button')].flatMap((button) => {
      const chevron = button.querySelector('.shell-chevron');
      if (!chevron) return [];
      const rect = chevron.getBoundingClientRect();
      const navBox = nav.getBoundingClientRect();
      const insideNavViewport = rect.top >= navBox.top - 0.5 && rect.bottom <= navBox.bottom + 0.5;
      const hit = insideNavViewport
        ? document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2)
        : null;
      return [{
        label: button.getAttribute('aria-label') ?? '',
        insetFromSidebarRight: round(sidebarBox.right - rect.right),
        overlapsBubble: !(
          rect.right <= bubbleBox.left
          || rect.left >= bubbleBox.right
          || rect.bottom <= bubbleBox.top
          || rect.top >= bubbleBox.bottom
        ),
        fullyInsideNavViewport: insideNavViewport,
        hitInsideButton: hit ? button.contains(hit) : null,
      }];
    });

    return {
      viewport: { width: window.innerWidth, height: window.innerHeight },
      documentScrollHeight: doc.scrollHeight,
      documentScrollTop: doc.scrollTop,
      header: box(shell),
      sidebar: { ...box(sidebar), collapsed: sidebar.classList.contains('is-collapsed') },
      brand: {
        ...box(brand),
        logo: brandLogo ? { alt: brandLogo.getAttribute('alt') ?? '', ...box(brandLogo) } : null,
      },
      footer: {
        ...box(footer),
        text: footer.textContent?.trim() ?? '',
        gapToSidebarBottom: round(sidebarBox.bottom - footer.getBoundingClientRect().bottom),
      },
      navigation: box(navigation),
      nav: {
        ...box(nav),
        scrollHeight: nav.scrollHeight,
        clientHeight: nav.clientHeight,
        scrollTop: round(nav.scrollTop),
        scrollbarWidth: nav.offsetWidth - nav.clientWidth,
      },
      main: {
        ...box(main),
        scrollHeight: main.scrollHeight,
        clientHeight: main.clientHeight,
        scrollTop: round(main.scrollTop),
        paddingRight: round(Number.parseFloat(mainStyle.paddingRight)),
        paddingBottom: round(Number.parseFloat(mainStyle.paddingBottom)),
        contentRight: round(contentRight),
      },
      bubble: {
        ...box(bubble),
        centreOffsetFromNavigationRight: round(
          bubbleBox.left + bubbleBox.width / 2 - navigation.getBoundingClientRect().right,
        ),
      },
      chevrons,
      overflowElements,
    };
  });
}

for (const route of ROUTES) {
  test(`keeps the shell fixed to the viewport on ${route}`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
      if (message.type() !== 'error') return;
      // Keep the failing resource in the message so a failing run names the
      // origin instead of only saying that something went wrong.
      const location = message.location();
      errors.push(`${message.text()} @ ${location.url || '(inline)'}`);
    });

    await openShell(page, route);
    await expandGroups(page);
    const atTop = await readLayout(page);

    expect(atTop.documentScrollHeight).toBeLessThanOrEqual(atTop.viewport.height + 1);
    expect(atTop.documentScrollTop).toBe(0);
    expect(atTop.brand.top).toBeGreaterThanOrEqual(-0.5);
    expect(atTop.brand.logo).not.toBeNull();
    expect(atTop.brand.logo?.alt).toBe('Mafanikio');
    expect(atTop.brand.logo?.width).toBeGreaterThan(24);
    expect(atTop.footer.text).toContain('Synthetic staff');
    expect(atTop.brand.bottom).toBeLessThanOrEqual(atTop.navigation.top + 0.5);
    expect(atTop.footer.bottom).toBeLessThanOrEqual(atTop.viewport.height + 1.5);
    expect(Math.abs(atTop.footer.gapToSidebarBottom - 8)).toBeLessThanOrEqual(1);
    expect(await page.locator('.shell-header').count()).toBe(0);
    const expectedRightPadding = (page.viewportSize()?.width ?? 1280) <= 900 ? 16 : 24;
    expect(atTop.main.paddingRight).toBe(expectedRightPadding);
    expect(atTop.main.paddingBottom).toBeGreaterThanOrEqual(16);
    expect(atTop.main.contentRight).toBeLessThanOrEqual(atTop.viewport.width + 0.5);
    expect(atTop.overflowElements).toEqual([]);

    if (atTop.main.scrollHeight > atTop.main.clientHeight) {
      await page.locator('.shell-main').evaluate((node) => {
        node.scrollTop = node.scrollHeight;
      });
      await expect.poll(
        () => page.locator('.shell-main').evaluate((node) => node.scrollTop),
      ).toBeGreaterThan(0);
      const scrolled = await readLayout(page);
      expect(Math.abs(scrolled.header.top - atTop.header.top)).toBeLessThanOrEqual(0.5);
      expect(Math.abs(scrolled.sidebar.top - atTop.sidebar.top)).toBeLessThanOrEqual(0.5);
      expect(Math.abs(scrolled.footer.top - atTop.footer.top)).toBeLessThanOrEqual(0.5);
      expect(Math.abs(scrolled.bubble.top - atTop.bubble.top)).toBeLessThanOrEqual(0.5);
      expect(scrolled.documentScrollTop).toBe(0);
    }

    expect(errors).toEqual([]);
  });
}

test('scrolls the navigation list without a visible scrollbar', async ({ page }) => {
  await openShell(page, '/clients');
  await expandGroups(page);
  const before = await readLayout(page);

  expect(before.nav.scrollbarWidth).toBe(0);
  expect(before.nav.scrollHeight).toBeGreaterThan(before.nav.clientHeight);

  const nav = page.locator('.shell-sidebar nav');
  const box = await nav.boundingBox();
  if (!box) throw new Error('The navigation list has no box to point at.');
  await page.mouse.move(box.x + box.width / 2, box.y + Math.min(box.height / 2, 200));
  await page.mouse.wheel(0, 800);
  await expect.poll(() => nav.evaluate((node) => node.scrollTop)).toBeGreaterThan(0);

  const after = await readLayout(page);
  expect(Math.abs(after.footer.top - before.footer.top)).toBeLessThanOrEqual(0.5);
  expect(Math.abs(after.bubble.top - before.bubble.top)).toBeLessThanOrEqual(0.5);

  await nav.evaluate((node) => {
    node.scrollTop = 0;
  });
  await page.locator('.shell-nav-item').first().focus();
  let focusedInsideNav = false;
  for (let i = 0; i < 45; i += 1) {
    await page.keyboard.press('Tab');
    const state = await page.evaluate(() => {
      const list = document.querySelector('.shell-sidebar nav');
      const active = document.activeElement;
      if (!list || !active) return { insideNav: false, scrolled: 0, visible: false };
      const listBox = list.getBoundingClientRect();
      const activeBox = active.getBoundingClientRect();
      return {
        insideNav: list.contains(active),
        scrolled: list.scrollTop,
        visible: activeBox.top >= listBox.top - 1 && activeBox.bottom <= listBox.bottom + 1,
      };
    });
    focusedInsideNav = state.insideNav;
    if (state.insideNav && state.scrolled > 0 && state.visible) break;
  }
  expect(focusedInsideNav).toBe(true);
  expect(await nav.evaluate((node) => node.scrollTop)).toBeGreaterThan(0);
});

test('keeps chevrons inside the sidebar and clear of the collapse bubble', async ({ page }) => {
  await openShell(page, '/clients');
  await expandGroups(page);
  const expanded = await readLayout(page);

  expect(expanded.chevrons.length).toBeGreaterThan(0);
  for (const chevron of expanded.chevrons) {
    expect(chevron.insetFromSidebarRight).toBeGreaterThanOrEqual(12);
    expect(chevron.overlapsBubble).toBe(false);
    if (chevron.fullyInsideNavViewport) {
      expect(chevron.hitInsideButton).toBe(true);
    }
  }

  await page.getByRole('button', { name: 'Collapse navigation' }).click();
  await expect(page.locator('.shell-sidebar')).toHaveClass(/is-collapsed/);
  // The rail animates its width for 150ms; measure after the transition lands.
  await expect.poll(
    () => page.locator('.shell-sidebar').evaluate((node) => node.getBoundingClientRect().width),
  ).toBe(56);
  const collapsed = await readLayout(page);

  expect(collapsed.brand.logo).not.toBeNull();
  expect(collapsed.brand.logo?.alt).toBe('Mafanikio');
  expect(collapsed.brand.logo?.width).toBe(30);
  expect(collapsed.chevrons).toHaveLength(0);
  expect(collapsed.sidebar.width).toBe(56);
  expect(Math.abs(collapsed.bubble.centreOffsetFromNavigationRight)).toBeLessThanOrEqual(2);
  expect(collapsed.documentScrollHeight).toBeLessThanOrEqual(collapsed.viewport.height + 1);
  expect(await page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth,
  )).toBe(true);
});
