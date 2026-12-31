import { expect, test, type Locator } from '@playwright/test';
import { mockSignedIn } from './helpers/session';

async function iconNames(icons: Locator) {
  return icons.evaluateAll((elements) => elements.map((element) =>
    [...element.classList].find((name) => name.startsWith('lucide-') && name !== 'lucide'),
  ));
}

test('keeps shared navigation icons aligned and avoids repeated glyphs within navigation groups', async ({ page }) => {
  await mockSignedIn(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/dashboard');

  const navigation = page.getByRole('navigation', { name: 'Main navigation' });
  const topLevelItems = navigation.locator(':scope > ul > li > .shell-nav-item');
  const topLevelIcons = topLevelItems.locator('.nav-icon svg');
  const topLevelNames = await iconNames(topLevelIcons);
  expect(topLevelNames.every(Boolean)).toBe(true);
  expect(new Set(topLevelNames).size).toBe(topLevelNames.length);

  const iconMetrics = await topLevelIcons.evaluateAll((icons) => icons.map((icon) => {
    const style = getComputedStyle(icon);
    return { width: style.width, height: style.height, strokeWidth: style.strokeWidth };
  }));
  expect(iconMetrics.every((metric) => metric.width === '16px' && metric.height === '16px' && metric.strokeWidth === '1.5px')).toBe(true);

  for (const label of ['Accounts', 'Transactions', 'Accounting', 'Campaigns', 'Reports', 'Import', 'Settings']) {
    const groupButton = navigation.getByRole('button', { name: label, exact: true });
    await groupButton.click();
    const group = groupButton.locator('xpath=..');
    const childIcons = group.locator('.shell-submenu svg.shell-nav-icon');
    const childNames = await iconNames(childIcons);
    expect(childNames.length, `${label} should render its navigation icons`).toBeGreaterThan(0);
    expect(childNames.every(Boolean), `${label} should render Lucide glyphs`).toBe(true);
    expect(new Set(childNames).size, `${label} should avoid repeated glyphs among its children`).toBe(childNames.length);
  }
});

test('renders one correctly sized icon for every report entry across report modules', async ({ page }) => {
  await mockSignedIn(page);
  await page.setViewportSize({ width: 1280, height: 800 });

  for (const route of [
    '/reports/loan',
    '/reports/saving',
    '/reports/transaction',
    '/reports/client',
    '/reports/msp',
    '/reports/statement',
  ]) {
    await page.goto(route);
    const entries = page.locator('.report-category-link');
    const icons = entries.locator('.report-category-icon svg');
    await expect(entries.first()).toBeVisible();
    expect(await icons.count(), `${route} should render one icon per report`).toBe(await entries.count());
    const metrics = await icons.evaluateAll((elements) => elements.map((element) => {
      const style = getComputedStyle(element);
      return { width: style.width, height: style.height, hidden: element.getAttribute('aria-hidden') };
    }));
    expect(metrics.every((metric) => metric.width === '16px' && metric.height === '16px' && metric.hidden === 'true'), route).toBe(true);
  }

  await page.goto('/accounting/reports');
  const accountingEntries = page.locator('.report-category-link');
  const accountingIcons = accountingEntries.locator('.report-category-icon svg');
  await expect(accountingEntries.first()).toBeVisible();
  expect(await accountingIcons.count()).toBe(await accountingEntries.count());
  const accountingMetrics = await accountingIcons.evaluateAll((elements) => elements.map((element) => {
    const style = getComputedStyle(element);
    return { width: style.width, height: style.height, hidden: element.getAttribute('aria-hidden') };
  }));
  expect(accountingMetrics.every((metric) => metric.width === '16px' && metric.height === '16px' && metric.hidden === 'true')).toBe(true);
});
