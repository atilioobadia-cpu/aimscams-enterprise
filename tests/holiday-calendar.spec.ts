import { expect, test } from '@playwright/test';
import { mockSignedIn } from './helpers/session';

const pad = (value: number) => String(value).padStart(2, '0');
const iso = (year: number, month: number, day: number) => `${year}-${pad(month + 1)}-${pad(day)}`;

test('holiday calendar dates align in order and the register sorts by date', async ({ page }) => {
  const consoleErrors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });
  await page.clock.setFixedTime(new Date(2026, 10, 26, 12, 0, 0));
  await mockSignedIn(page);
  const holidays = [
    { id: 'holiday-28', name: 'Synthetic holiday 28', holidayDate: iso(2026, 10, 28), branchId: null },
    { id: 'holiday-3', name: 'Synthetic holiday 3', holidayDate: iso(2026, 10, 3), branchId: null },
    { id: 'holiday-17', name: 'Synthetic holiday 17', holidayDate: iso(2026, 10, 17), branchId: null },
  ];
  await page.route('**/api/settings/holidays', (route) => route.fulfill({ json: holidays }));
  await page.route('**/api/settings/branches', (route) => route.fulfill({ json: [{ id: 'branch-1', name: 'Synthetic main branch', isDefault: true }] }));

  await page.goto('/settings/policies');
  await page.getByRole('tab', { name: 'Holidays' }).click();

  const calendar = page.locator('.holiday-calendar-grid');
  await expect(calendar).toBeVisible();
  await expect(calendar).toHaveCSS('display', 'table');
  await expect(calendar.locator('thead th')).toHaveText(['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']);
  await expect(calendar.locator('tbody tr')).toHaveCount(5);

  const geometry = await calendar.evaluate((table) => {
    const rect = (element: Element) => {
      const box = element.getBoundingClientRect();
      return { x: Math.round(box.x), y: Math.round(box.y), width: Math.round(box.width) };
    };
    const headers = Array.from(table.querySelectorAll('thead th')).map(rect);
    const cells = Array.from(table.querySelectorAll('tbody tr:first-child td')).map(rect);
    return { headers, cells, cardFits: table.getBoundingClientRect().width <= window.innerWidth + 1 };
  });
  expect(geometry.cells).toHaveLength(7);
  expect(new Set(geometry.cells.map((cell) => cell.y)).size).toBe(1);
  expect(Math.max(...geometry.cells.map((cell) => cell.width)) - Math.min(...geometry.cells.map((cell) => cell.width))).toBeLessThanOrEqual(1);
  for (let index = 1; index < geometry.cells.length; index += 1) {
    expect(geometry.cells[index]?.x).toBeGreaterThan(geometry.cells[index - 1]?.x ?? 0);
  }
  expect(geometry.headers.map((header) => header.x)).toEqual(geometry.cells.map((cell) => cell.x));
  expect(geometry.cardFits).toBe(true);

  await expect(calendar.locator('tbody tr:first-child td > .holiday-day-number')).toHaveText(['1', '2', '3', '4', '5', '6', '7']);
  await expect(calendar.locator('td[aria-label^="2026-11-03"] .holiday-day-event')).toHaveText('Synthetic holiday 3');
  await expect(calendar.locator('td[aria-label^="2026-11-17"] .holiday-day-event')).toHaveText('Synthetic holiday 17');
  await expect(calendar.locator('td[aria-label^="2026-11-28"] .holiday-day-event')).toHaveText('Synthetic holiday 28');

  await page.locator('.holiday-calendar-controls button[aria-label="Next month"]').click();
  await expect(calendar.locator('tbody tr')).toHaveCount(5);
  await expect(calendar.locator('td.is-outside-month > .holiday-day-number')).toHaveText(['29', '30', '1', '2']);
  await page.locator('.holiday-calendar-controls button[aria-label="Previous month"]').click();
  await expect(calendar).toHaveAttribute('aria-label', 'November 2026 holiday dates');

  const register = page.locator('.grid-wrap table.data-grid').last();
  await expect(register.locator('thead th')).toHaveText(['S/N', 'Name', 'Date', 'Recurring', 'Branch']);
  await expect(register.locator('tbody time').first()).toHaveText('03-11-2026');
  const registerDates = await register.locator('tbody time').evaluateAll((nodes) => nodes.map((node) => node.getAttribute('datetime')));
  expect(registerDates).toEqual([...registerDates].sort());

  expect(consoleErrors).toEqual([]);
  await page.screenshot({ path: `C:\\Users\\atili\\AppData\\Local\\Temp\\opencode\\holiday-calendar-after-${test.info().project.name}.png`, fullPage: true });
});
