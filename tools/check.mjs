// Opens the site in Chrome and checks both versions. Run it from any folder that has playwright-core installed:
//   npm i playwright-core && node path/to/tools/check.mjs http://localhost:8000
import { createRequire } from 'node:module';
const { chromium } = createRequire(process.cwd() + '/')('playwright-core');
const url = process.argv[2] ?? 'http://localhost:8000';
const browser = await chromium.launch({
  executablePath: process.env.CHROME, channel: process.env.CHROME ? undefined : 'chrome',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', ...(process.env.CI_NO_SANDBOX ? ['--no-sandbox'] : [])],
});
let failed = 0;
const check = (name, ok, note = '') => { if (!ok) failed++; console.log(`${ok ? 'pass' : 'FAIL'}  ${name}${note ? `  (${note})` : ''}`); };

async function open(query, options = {}, before) {
  const context = await browser.newContext({ viewport: { width: 1200, height: 660 }, ...options });
  const page = await context.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('response', (r) => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
  if (before) await before(page);
  await page.goto(`${url}/${query}`);
  const skip = (s) => page.evaluate((x) => window.portfolioDesk.skip(x), s);
  const desk = async () => { await page.waitForSelector('html.ready', { timeout: 45000 }); await skip(3); };
  const stats = () => page.evaluate(() => window.portfolioDesk.stats());
  return { page, errors, skip, desk, stats, size: () => page.evaluate(() => [...performance.getEntriesByType('navigation'), ...performance.getEntriesByType('resource')].reduce((n, r) => n + r.decodedBodySize, 0)), close: () => context.close() };
}

const tests = [
  async function deskOnDesktop() {
    const t = await open('?view=desk'); await t.desk();
    for (const name of ['about', 'experience', 'projects', 'services', 'contact']) {
      await t.page.click(`.bar a[href="#${name}"]`); await t.page.waitForTimeout(60); await t.skip(3);
      const s = await t.stats(); check(`desk: menu opens ${name}`, s.view === name && s.moving === 0);
    }
    const mail = await t.page.getAttribute('#panel-links a', 'href'); check('desk: contact shows a working email link', mail?.startsWith('mailto:'));
    await t.page.keyboard.press('Escape'); await t.page.waitForTimeout(60); await t.skip(3); check('desk: Escape returns to the desk', (await t.stats()).view === 'home');
    await t.page.mouse.click(790, 440); await t.skip(6); let s = await t.stats(); check('desk: clicking a disk loads it', s.view === 'projects' && s.item === 0, `item ${s.item}`);
    for (let i = 0; i < 4; i++) { await t.page.keyboard.press('ArrowRight'); await t.skip(6); } s = await t.stats(); check('desk: arrow keys go round all disks', s.item === 0);
    for (let i = 0; i < 5; i++) await t.page.keyboard.press('ArrowRight'); await t.skip(8); s = await t.stats(); check('desk: fast key presses settle', s.item === 1 && s.moving === 0);
    await t.page.setViewportSize({ width: 500, height: 900 }); await t.skip(1); check('desk: survives a resize', (await t.stats()).item === 1);
    const size = await t.size(); check('desk: no errors', !t.errors.length, t.errors.join('; ')); check('desk: under 1.2 MB before compression', size > 5e5 && size < 1.2e6, `${Math.round(size / 1024)} KB`);
    await t.close();
  },
  async function deskOnPhone() {
    const t = await open('?view=desk#services', { viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true }); await t.desk();
    check('phone: a link opens its section', (await t.stats()).view === 'services');
    await t.page.click('[data-step="1"]'); await t.skip(3); check('phone: next shows the second card', (await t.stats()).page === 1);
    const off = await t.page.evaluate(() => [...document.querySelectorAll('.bar a, #panel button:not([hidden]), .tools button')].filter((e) => { const r = e.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth || r.height < 38 && !e.matches('.wordmark'); }).length);
    check('phone: controls fit and are large enough to tap', off === 0, `${off} problems`); check('phone: no errors', !t.errors.length, t.errors.join('; '));
    await t.page.click('[data-simple]'); check('phone: simple version opens from the desk', await t.page.isVisible('main h1'));
    await t.page.click('[data-open-desk]'); await t.page.waitForSelector('html.ready'); check('phone: desk reopens', await t.page.isVisible('#stage canvas'));
    await t.close();
  },
  async function simpleVersion() {
    const t = await open('?view=simple', { viewport: { width: 360, height: 740 } });
    await t.page.waitForLoadState('networkidle');
    check('simple: does not download the 3D code', !(await t.page.evaluate(() => performance.getEntriesByType('resource').some((r) => /three|desk/.test(r.name)))), `${Math.round((await t.size()) / 1024)} KB`);
    check('simple: no sideways scroll at 360px', await t.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    check('simple: every image loads', await t.page.evaluate(() => [...document.images].every((i) => i.naturalWidth)));
    check('simple: favicon exists', (await t.page.request.get(`${url}/favicon.ico`)).ok()); check('simple: no errors', !t.errors.length, t.errors.join('; '));
    await t.close();
  },
  async function choosesSimple() {
    let t = await open('', { reducedMotion: 'reduce' }); check('reduced motion starts simple', await t.page.isVisible('main h1') && !(await t.page.evaluate(() => document.documentElement.classList.contains('desk')))); await t.close();
    t = await open('', {}, (p) => p.addInitScript(() => Object.defineProperty(navigator, 'connection', { value: { effectiveType: '3g' } }))); check('3G starts simple', !(await t.page.evaluate(() => document.documentElement.classList.contains('desk')))); await t.close();
    t = await open('?view=desk', {}, (p) => p.route('**/three.min.js', (r) => r.abort())); await t.page.waitForFunction(() => !document.documentElement.classList.contains('desk')); check('failed 3D download falls back to simple', await t.page.isVisible('main h1')); await t.close();
    t = await open('?view=simple', { javaScriptEnabled: false }); check('works without JavaScript', await t.page.isVisible('#contact')); await t.close();
  },
];
await Promise.all(tests.map((t) => t().catch((e) => check(t.name, false, e.message.split('\n')[0]))));
await browser.close();
console.log(failed ? `${failed} failed` : 'all passed'); process.exit(failed ? 1 : 0);
