import { chromium, type FullConfig } from '@playwright/test';
import { emptyDashboardReport } from './helpers/session';

const WARM_ROUTES = [
  { path: '/', signedIn: false },
  { path: '/access', signedIn: false },
  { path: '/dashboard', signedIn: true },
  { path: '/clients', signedIn: true },
];

/**
 * The suite runs against a cold Vite dev server, and its first request for a
 * route pays for transforming that route's whole module graph. Under parallel
 * workers that cold cost has pushed the first content assertion past its 5s
 * timeout. Requesting every route once here removes that startup variance
 * without loosening any assertion in the tests themselves.
 */
export default async function warmDevServer(config: FullConfig) {
  const baseURL = config.projects[0]?.use.baseURL;
  if (!baseURL) return;

  const browser = await chromium.launch({ channel: 'chromium' });
  try {
    const context = await browser.newContext();
    for (const route of WARM_ROUTES) {
      const page = await context.newPage();
      await page.route('**/api/**', (warmRoute) => warmRoute.fulfill({
        json: route.signedIn
          ? {
              authenticated: true,
              userId: 'warm-up',
              name: 'Warm-up',
              permissions: ['clients.view', 'dashboard.members.view'],
            }
          : { authenticated: false },
      }));
      await page.route('**/api/clients**', (clientRoute) => clientRoute.fulfill({ json: [] }));
      await page.route('**/api/dashboard/members', (memberRoute) => memberRoute.fulfill({
        json: { totalMembers: '0', activeMembers: '0' },
      }));
      await page.route('**/api/dashboard/reports', (reportRoute) => reportRoute.fulfill({
        json: emptyDashboardReport(),
      }));
      await page.goto(`${baseURL}${route.path}`, { waitUntil: 'domcontentloaded' });
      await page.close();
    }
    await context.close();
  } finally {
    await browser.close();
  }
}
