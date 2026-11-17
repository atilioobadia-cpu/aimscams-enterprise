import type { Page } from '@playwright/test';

/**
 * Permission codes granted to the synthetic signed-in staff user in tests.
 * They mirror the Enterprise codes in `src/routing/routes.ts`.
 */
export const ALL_PERMISSIONS = [
  'dashboard.members.view',
  'clients.view',
  'loans.view',
  'savings.view',
  'transactions.view',
  'accounting.view',
  'messages.view',
  'reports.view',
  'imports.view',
  'settings.organisation.view',
  'settings.accounting.view',
  'settings.branch.view',
  'settings.branch.create',
  'settings.branch.edit',
  'settings.product.view',
  'settings.policy.view',
  'settings.autodebit.view',
  'settings.user.view',
  'settings.role.view',
] as const;

type SignedInOptions = {
  name?: string;
  email?: string | null;
  permissions?: readonly string[];
};

/**
 * Answers every API probe the shell makes while signed in. Register this
 * before any test-specific route so the specific handler wins (Playwright
 * matches the most recently registered route first).
 */
export async function mockSignedIn(page: Page, options: SignedInOptions = {}) {
  const permissions = options.permissions ?? ALL_PERMISSIONS;
  const email = options.email === undefined ? 'staff@example.invalid' : options.email;

  await page.route('**/api/auth/me', (route) => route.fulfill({
    json: {
      authenticated: true,
      userId: 'synthetic-user',
      name: options.name ?? 'Synthetic staff',
      ...(email ? { email } : {}),
      permissions: [...permissions],
    },
  }));
  await page.route('**/api/clients**', (route) => route.fulfill({ json: [] }));
  await page.route('**/api/dashboard/members', (route) => route.fulfill({
    json: { totalMembers: '0', activeMembers: '0' },
  }));
}

export async function mockSignedOut(page: Page) {
  await page.route('**/api/auth/me', (route) => route.fulfill({
    json: { authenticated: false },
  }));
}
