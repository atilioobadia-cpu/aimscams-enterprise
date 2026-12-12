/**
 * Captures real-browser evidence for the shared row action menu and page-size
 * selector. Uses synthetic data only and never contacts an enterprise API.
 */
import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from '@playwright/test';

const port = 4179;
const baseURL = `http://127.0.0.1:${port}`;
const evidenceDir = path.resolve('evidence/acceptance-2026-11-18/ui-controls');
const permissions = [
  'dashboard.members.view', 'clients.view', 'loans.view', 'loans.edit',
  'savings.view', 'savings.create', 'savings.edit', 'savings.delete',
  'transactions.view', 'accounting.view', 'messages.view', 'reports.view',
  'imports.view', 'settings.organisation.view', 'settings.accounting.view',
  'settings.branch.view', 'settings.branch.create', 'settings.branch.edit',
  'settings.product.view', 'settings.product.create', 'settings.product.edit',
  'settings.product.delete', 'settings.policy.view', 'settings.autodebit.view',
  'settings.user.view', 'settings.role.view',
];
const accounts = Array.from({ length: 12 }, (_, index) => ({
  id: `savings-${index + 1}`,
  accountNumber: `SV-${String(index + 1).padStart(3, '0')}`,
  accountName: `Synthetic savings ${index + 1}`,
  clientId: `client-${index + 1}`,
  productId: 'savings-product-1',
  type: 'Savings',
  status: 'Active',
  createdAt: '2026-11-01T08:00:00Z',
}));

await mkdir(evidenceDir, { recursive: true });

const server = spawn(
  process.execPath,
  ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', String(port), '--strictPort'],
  { stdio: ['ignore', 'pipe', 'pipe'] },
);
let serverLog = '';
server.stdout.on('data', (chunk) => { serverLog += String(chunk); });
server.stderr.on('data', (chunk) => { serverLog += String(chunk); });

async function waitForServer() {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      const response = await fetch(baseURL);
      if (response.ok) return;
    } catch {
      // Server is still starting.
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`Vite did not start. ${serverLog.slice(-2000)}`);
}

let browser;
try {
  await waitForServer();
  browser = await chromium.launch({ channel: 'chromium' });
  const results = [];

  for (const [name, viewport] of [
    ['desktop', { width: 1440, height: 900 }],
    ['mobile', { width: 320, height: 720 }],
  ]) {
    const context = await browser.newContext({ viewport });
    const page = await context.newPage();
    const errors = [];
    const failedRequests = [];
    page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(`console: ${message.text()}`);
    });
    page.on('requestfailed', (request) => {
      failedRequests.push(`${request.method()} ${request.url()} ${request.failure()?.errorText ?? ''}`);
    });

    await page.route((url) => url.pathname.startsWith('/api/'), (route) => {
      const pathname = new URL(route.request().url()).pathname;
      if (pathname === '/api/auth/me') {
        return route.fulfill({ json: {
          authenticated: true,
          userId: 'synthetic-user',
          name: 'Synthetic staff',
          email: 'staff@example.invalid',
          permissions,
        } });
      }
      if (pathname === '/api/access/savings-accounts') return route.fulfill({ json: accounts });
      if (pathname === '/api/antiforgery/token') return route.fulfill({ json: { token: 'synthetic-token' } });
      return route.fulfill({ json: [] });
    });

    await page.goto(`${baseURL}/account/saving`);
    await page.getByRole('heading', { name: 'Savings', level: 1 }).waitFor();
    await page.screenshot({ path: path.join(evidenceDir, `${name}-row-actions-closed.png`) });

    const trigger = page.getByRole('button', { name: 'Actions for savings account SV-001' });
    await trigger.click();
    const menu = page.getByRole('menu', { name: 'Actions for savings account SV-001' });
    await menu.waitFor();
    await page.screenshot({ path: path.join(evidenceDir, `${name}-row-actions-open.png`) });

    const menuBox = await menu.boundingBox();
    const viewportBox = page.viewportSize() ?? { width: 0, height: 0 };
    const menuWithinViewport = Boolean(menuBox
      && menuBox.x >= 0
      && menuBox.y >= 0
      && menuBox.x + menuBox.width <= viewportBox.width
      && menuBox.y + menuBox.height <= viewportBox.height);
    const menuStyles = await menu.evaluate((element) => {
      const menuStyle = getComputedStyle(element);
      const firstItem = element.querySelector('[role="menuitem"]');
      const itemStyle = firstItem ? getComputedStyle(firstItem) : null;
      return {
        backgroundColor: menuStyle.backgroundColor,
        borderColor: menuStyle.borderColor,
        itemColor: itemStyle?.color ?? null,
        itemCount: element.querySelectorAll('[role="menuitem"]').length,
      };
    });

    await page.keyboard.press('Escape');
    const sizeSelect = page.getByRole('combobox', { name: 'Rows per page for Savings accounts' });
    await sizeSelect.selectOption('500');
    await page.screenshot({ path: path.join(evidenceDir, `${name}-page-size-500.png`) });
    const selectedSize = await sizeSelect.inputValue();
    const visibleRows = await page.locator('section[aria-label="Savings accounts"] tbody tr').count();

    results.push({
      viewport: name,
      viewportSize: viewportBox,
      menuBox,
      menuWithinViewport,
      menuStyles,
      selectedSize,
      visibleRows,
      errors,
      failedRequests,
    });
    await context.close();
  }

  await writeFile(
    path.join(evidenceDir, 'ui-controls-check.json'),
    `${JSON.stringify({ capturedAt: new Date().toISOString(), results }, null, 2)}\n`,
  );
  console.log(JSON.stringify({ results }, null, 2));
} finally {
  if (browser) await browser.close();
  server.kill('SIGTERM');
}
