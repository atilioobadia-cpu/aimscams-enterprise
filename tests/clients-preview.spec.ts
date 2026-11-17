import { expect, test } from '@playwright/test';

test('client workspace shows the connected clients register', async ({ page }) => {
  await page.route('**/api/clients**', (route) => route.fulfill({ json: [] }));
  await page.goto('/clients');
  await expect(page.getByRole('heading', { name: 'Clients', exact: true })).toBeVisible();
  await expect(page.getByText('No clients found.')).toBeVisible();
});
