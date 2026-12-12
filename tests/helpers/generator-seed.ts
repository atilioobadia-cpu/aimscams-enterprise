import type { Page } from '@playwright/test';
import { mockSignedIn } from './session';

/** Shared setup for generated UI specs that begin from a signed-in dashboard. */
export async function seedSignedInDashboard(page: Page): Promise<void> {
  await mockSignedIn(page);
  await page.goto('/dashboard');
}
