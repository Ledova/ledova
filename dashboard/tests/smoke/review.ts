import { chromium, type Locator } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { LONG_NAME, openGroup, type Role, serveASignedInAccount, visibleSidebar } from './account.ts';

const root = resolve('.cache/ux');
const baseline = process.argv[2];
if (baseline && !/^\d{13}$/.test(baseline)) throw new Error('Pass a previous review ID.');
const previous = baseline ? JSON.parse(await readFile(`${root}/${baseline}/review.json`, 'utf8')) : null;
const id = String(Date.now());
const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const revision = git('rev-parse', '--short', 'HEAD') + (git('status', '--porcelain') ? ' + local changes' : '');
const folder = `${root}/${id}`;
const origin = 'http://127.0.0.1:4174';
const assets = new Set(await readdir('dist', { recursive: true }));
const views = [
  { width: 393, height: 852 },
  { width: 320, height: 640 },
  { width: 1280, height: 800 },
];
const shots: object[] = [];
const browser = await chromium.launch();

async function visit(viewport: (typeof views)[number], role: Role, count = 2, late = false) {
  const context = await browser.newContext({
    viewport,
    baseURL: origin,
    locale: 'en-AU',
    timezoneId: 'Australia/Sydney',
    hasTouch: viewport.width < 768,
    isMobile: viewport.width < 768,
    serviceWorkers: 'block',
    reducedMotion: 'reduce',
  });
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    await page.clock.setFixedTime(new Date(late ? '2026-12-14T11:01:00+11:00' : '2026-12-14T10:00:00+11:00'));
    await context.route('**/*', (route) => {
      const request = route.request();
      const url = new URL(request.url());
      const asset = request.isNavigationRequest() ? 'index.html' : url.pathname.slice(1);
      if (url.origin !== origin || request.method() !== 'GET' || !assets.has(asset)) return route.abort();
      return route.fulfill({ path: resolve('dist', asset) });
    });
    await serveASignedInAccount(page, role, count);
    let errors = 0;
    page.on('pageerror', () => errors++);
    page.on('console', (message) => {
      if (message.type() === 'error') errors++;
    });
    const button = (name: string) => page.getByRole('button', { name, exact: true });
    const link = (name: string | RegExp) => page.getByRole('link', { name, exact: typeof name === 'string' });
    const ordinary = button('Explore Ordinary shares (ORD)');
    const decision = link('1 decision to review');
    async function capture(task: string, step: string, ready: Locator) {
      await ready.waitFor();
      const html = page.locator('html');
      await html.evaluate((node) => node.ownerDocument.fonts.ready);
      const image = await page.screenshot({ animations: 'disabled' });
      const date = page.locator('main input[type=date]').first();
      const facts = {
        overflow: await html.evaluate((node) => node.scrollWidth > node.clientWidth),
        ...((await date.isVisible()) ? { date: await date.inputValue(), latest: await date.getAttribute('max') } : {}),
      };
      const add = button('Add (shareholder)');
      const box = (await add.isVisible()) ? await add.boundingBox() : null;
      shots.push({
        task,
        step,
        ...viewport,
        ...facts,
        errors,
        addTop: box && Math.round(box.y),
        addVisible: box && box.y >= 0 && box.y + box.height <= viewport.height,
        image: image.toString('base64'),
      });
      errors = 0;
    }
    await page.goto('/');
    if (role === 'company') {
      const start = link('Set up your ledger');
      if (!late) await capture('Start a ledger', 'Dashboard', start);
      await start.click();
      const add = link('Add (share class)');
      if (!late) await capture('Start a ledger', 'Ledger', add);
      await add.click();
      await capture('Start a ledger', late ? '11:01 am' : '10 am', button('Continue'));
    } else if (role === 'investor') {
      await capture('Understand ownership', 'My holdings', ordinary);
      await ordinary.click();
      const certificates = link('Certificates (Ordinary shares)');
      await capture('Understand ownership', 'Ordinary shares', certificates);
      await certificates.click();
      await capture('Understand ownership', 'Certificates', page.getByRole('heading', { name: 'Certificate records' }));
    } else {
      await decision.waitFor();
      if (count === 2) {
        await capture('Review a decision', 'Dashboard', decision);
        await decision.click();
        const transfer = link(/Transfer · Founder to Investor/);
        await capture('Review a decision', 'Filtered activity', transfer);
        await transfer.click();
        const review = page.getByRole('button', { name: /^Review and approve [(]transfer/ });
        await capture('Review a decision', 'Pending transfer', review);
        await review.click();
        await capture(
          'Review a decision',
          'Ownership impact',
          page.getByRole('table', { name: 'Transfer ownership impact' }),
        );
        await button('Cancel').click();
        await page.locator('a[href$="#activity"]:not([aria-disabled="true"])').first().waitFor({ state: 'attached' });
        await page.goBack();
        await transfer.waitFor();
        await page.goBack();
        await capture('Review a decision', 'Back', decision);
        const change = async (name: string) => {
          await button('Switch company').click();
          await page.getByRole('combobox', { name: 'Your companies' }).fill(name);
          await page.getByRole('option', { name, exact: false }).click();
        };
        await change('Second Demo');
        await ordinary.filter({ hasText: '12' }).waitFor();
        await capture('Switch company', 'Member', ordinary);
        await change(LONG_NAME);
        await capture('Switch company', 'Administrator and member', decision);
      }
      const people = await openGroup(await visibleSidebar(page), 'Shareholders');
      await people.getByRole('link', { name: 'All shareholders' }).click();
      const add = button('Add (shareholder)');
      await add.waitFor();
      await page.getByText(new RegExp(`of ${count} people$`)).waitFor();
      await capture('Add a shareholder', `${count} holders`, add);
      if (count === 100) {
        await add.click();
        const issue = button('Issue new shares');
        await capture('Add a shareholder', 'Choose source', issue);
        await issue.click();
        await capture('Add a shareholder', 'Choose class', button('Ordinary shares · ORD'));
      }
    }
  } finally {
    await context.close();
  }
}

try {
  for (const view of views) {
    await visit(view, 'investor');
    await visit(view, 'company');
    await visit(view, 'company', 2, true);
    await visit(view, 'both');
    await visit(view, 'both', 100);
  }
} finally {
  await browser.close();
}
const current = { revision, id, shots };
const template = await readFile(new URL('./review.html', import.meta.url), 'utf8');
const page = template.replace('REVIEW_DATA', () => JSON.stringify({ previous, current }).replaceAll('<', '\\u003c'));
await mkdir(root, { recursive: true });
await mkdir(folder);
await writeFile(`${folder}/review.json`, JSON.stringify(current));
await writeFile(`${folder}/index.html`, page);
console.log(`UX review ${id} · ${shots.length} captures · ${pathToFileURL(folder + '/index.html')}`);
