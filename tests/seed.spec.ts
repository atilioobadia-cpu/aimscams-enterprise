import { expect, test } from '@playwright/test';
import { mockSignedIn } from './helpers/session';

test('startup removes reserved fixture rows and preserves local user rows', async ({ page }) => {
  await mockSignedIn(page);
  await page.addInitScript(() => {
    localStorage.setItem('aimscams-enterprise:request:v2', JSON.stringify([
      { id: 'request-1', name: 'Reserved fixture' },
      { id: 'local-user-row', name: 'Local user record' },
    ]));
  });

  await page.goto('/dashboard');
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
  await expect.poll(() => page.evaluate(() => localStorage.getItem('aimscams-enterprise:request:v2')))
    .toBe(JSON.stringify([{ id: 'local-user-row', name: 'Local user record' }]));
});
