import { chromium } from '@playwright/test';

const BASE = process.env.BASE_URL ?? 'http://localhost:5173';
const browser = await chromium.launch({ channel: 'chromium' });

async function inspect(route, width, height) {
  const page = await browser.newPage({ viewport: { width, height } });
  const errors = [];
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
  await page.route('**/api/auth/me', (route2) => route2.fulfill({ json: { authenticated: false } }));
  await page.route('**/api/dashboard/members', (route2) => route2.fulfill({ json: { totalMembers: '0', activeMembers: '0' } }));
  await page.goto(`${BASE}${route}`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.shell-sidebar');
  for (let i = 0; i < 30; i += 1) {
    const button = page.locator('.shell-nav-button[aria-expanded="false"]').first();
    if (!(await button.count())) break;
    await button.click();
  }
  await page.waitForTimeout(250);

  const data = await page.evaluate(() => {
    const rect = (node) => {
      if (!node) return null;
      const r = node.getBoundingClientRect();
      return { top: +r.top.toFixed(1), bottom: +r.bottom.toFixed(1), left: +r.left.toFixed(1), right: +r.right.toFixed(1), width: +r.width.toFixed(1), height: +r.height.toFixed(1) };
    };
    const style = (node) => {
      if (!node) return null;
      const s = getComputedStyle(node);
      return { position: s.position, overflowY: s.overflowY, minHeight: s.minHeight, height: s.height, paddingRight: s.paddingRight, flex: s.flex };
    };
    const shell = document.querySelector('.shell-preview');
    const layout = document.querySelector('.shell-layout');
    const header = document.querySelector('.shell-header');
    const sidebar = document.querySelector('.shell-sidebar');
    const nav = sidebar?.querySelector('nav');
    const main = document.querySelector('.shell-main');
    const footer = document.querySelector('.shell-sidebar-footer');
    const bubble = document.querySelector('.sidebar-collapse');

    const chevrons = [...document.querySelectorAll('.shell-nav-button')].map((button) => {
      const chevron = button.querySelector('svg.shell-chevron');
      const box = chevron?.getBoundingClientRect();
      const hit = box ? document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2) : null;
      return {
        label: button.getAttribute('aria-label'),
        rowRight: +button.getBoundingClientRect().right.toFixed(1),
        chevronRight: box ? +box.right.toFixed(1) : null,
        insideRow: hit ? button.contains(hit) : null,
        hit: hit ? `${hit.tagName.toLowerCase()}.${hit.getAttribute('class') ?? ''}` : null,
      };
    });

    const mainBox = main.getBoundingClientRect();
    const mainInnerRight = mainBox.right - parseFloat(getComputedStyle(main).paddingRight);
    let widest = null;
    for (const node of main.querySelectorAll('*')) {
      const box = node.getBoundingClientRect();
      if (box.width === 0 && box.height === 0) continue;
      if (!widest || box.right > widest.right) {
        widest = { right: +box.right.toFixed(1), tag: node.tagName.toLowerCase(), cls: (node.getAttribute('class') ?? '').slice(0, 48) };
      }
    }

    return {
      viewport: { width: innerWidth, height: innerHeight },
      document: {
        scrollHeight: document.scrollingElement.scrollHeight,
        clientHeight: document.scrollingElement.clientHeight,
        bodyScrollHeight: document.body.scrollHeight,
        scrollTop: document.scrollingElement.scrollTop,
      },
      shell: { rect: rect(shell), style: style(shell) },
      layout: { rect: rect(layout), style: style(layout) },
      header: rect(header),
      sidebar: { rect: rect(sidebar), style: style(sidebar) },
      nav: nav ? {
        rect: rect(nav), style: style(nav),
        scrollHeight: nav.scrollHeight, clientHeight: nav.clientHeight,
        scrollbarWidth: nav.offsetWidth - nav.clientWidth,
      } : null,
      main: { rect: rect(main), style: style(main), scrollHeight: main.scrollHeight, clientHeight: main.clientHeight, scrollWidth: main.scrollWidth, clientWidth: main.clientWidth, mainInnerRight: +mainInnerRight.toFixed(1) },
      footer: { rect: rect(footer), style: style(footer) },
      bubble: { rect: rect(bubble), style: style(bubble) },
      chevrons,
      widest,
      footerInsideSidebar: footer && sidebar ? +(sidebar.getBoundingClientRect().bottom - footer.getBoundingClientRect().bottom).toFixed(1) : null,
      footerInViewport: footer ? footer.getBoundingClientRect().top < innerHeight : null,
    };
  });
  await page.close();
  return { route, width, height, errors, ...data };
}

const out = [];
for (const route of ['/dashboard', '/clients']) out.push(await inspect(route, 1366, 900));
console.log(JSON.stringify(out, null, 2));
await browser.close();
