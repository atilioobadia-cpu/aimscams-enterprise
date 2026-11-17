import { chromium, type FullConfig } from '@playwright/test';

const WARM_ROUTES = ['/', '/dashboard', '/clients', '/access'];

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
    for (const path of WARM_ROUTES) {
      const page = await context.newPage();
      await page.route('**/api/**', (route) => route.fulfill({ json: { authenticated: false } }));
      await page.route('**/api/clients**', (route) => route.fulfill({ json: [] }));
      await page.route('**/api/dashboard/members', (route) => route.fulfill({ json: { totalMembers: '0', activeMembers: '0' } }));
      await page.goto(`${baseURL}${path}`, { waitUntil: 'networkidle' });
      await page.close();
    }
    await context.close();
  } finally {
    await browser.close();
  }
}
