import { test, expect } from '@playwright/test';
import { operationLabelForMutation } from '../src/ui/operationProgress';

test('shows operation-specific progress for API mutations, and hides it for reads', async ({ page }) => {
  let releaseMutation!: () => void;
  const mutationGate = new Promise<void>((resolve) => {
    releaseMutation = resolve;
  });

  await page.route('**/api/settings/__progress-ui-check', async (route) => {
    await mutationGate;
    await route.fulfill({ status: 204 });
  });

  await page.goto('/login');
  await page.evaluate(() => {
    void fetch('/api/settings/__progress-ui-check', { method: 'POST' });
  });

  try {
    const progress = page.getByRole('dialog', { name: 'Mafanikio' });
    await expect(progress).toBeVisible();
    await expect(progress).toHaveAttribute('aria-busy', 'true');
    await expect(progress.getByRole('status')).toContainText('Saving');
    await expect(progress.locator('.ui-spinner')).toBeVisible();
  } finally {
    releaseMutation();
  }

  await expect(page.getByRole('dialog')).toHaveCount(0);

  await page.route('**/api/settings/__progress-ui-check', (route) => route.fulfill({ status: 204 }));
  await page.evaluate(() => {
    void fetch('/api/settings/__progress-ui-check');
  });
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('classifies common system operations with the right progress label', () => {
  const operations = [
    ['POST', '/api/clients', 'Creating…'],
    ['POST', '/api/settings/account', 'Saving…'],
    ['PUT', '/api/settings/account', 'Updating…'],
    ['DELETE', '/api/clients/123', 'Deleting…'],
    ['POST', '/api/auth/password-reset/start', 'Sending…'],
    ['POST', '/api/auth/password-reset/verify', 'Verifying…'],
    ['POST', '/api/clients/123/cancel', 'Canceling…'],
    ['POST', '/api/transactions/post', 'Processing…'],
  ] as const;

  for (const [method, path, label] of operations) {
    expect(operationLabelForMutation(method, path)).toBe(label);
  }
});

test('shows Loading while the document is loading and hides it after load', async ({ page }) => {
  await page.addInitScript(() => {
    window.addEventListener('load', (event) => event.stopImmediatePropagation(), { once: true });
  });

  await page.goto('/login');
  const loadingDialog = page.getByRole('dialog', { name: 'Mafanikio' });
  await expect(loadingDialog).toBeVisible();
  await expect(loadingDialog.getByRole('status')).toContainText('Loading');

  await page.evaluate(() => window.dispatchEvent(new Event('load')));
  await expect(page.getByRole('dialog')).toHaveCount(0);
});
