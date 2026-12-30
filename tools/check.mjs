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
  const desk = async () => { await page.waitForSelector('html.ready', { timeout: 45000 }); await page.waitForFunction(() => window.portfolioDesk.stats().ready, null, { timeout: 45000 }); await page.evaluate(() => window.portfolioDesk.freeze(true)); await skip(3); await page.evaluate(() => window.portfolioDesk.draw()); };
  const stats = () => page.evaluate(() => window.portfolioDesk.stats());
  return { page, errors, skip, desk, stats, size: () => page.evaluate(() => [...performance.getEntriesByType('navigation'), ...performance.getEntriesByType('resource')].reduce((n, r) => n + r.decodedBodySize, 0)), close: () => context.close() };
}

const tests = [
  async function headsetOnDesktop() {
    const t = await open('?view=desk'); await t.desk(); let s = await t.stats();
    check('3D: opens on the headset', s.view === 'home' && !s.world); check('3D: the person has loaded', s.person);
    await t.page.click('.bar a[href="#experience"]'); await t.page.waitForTimeout(60); await t.skip(3); s = await t.stats();
    check('3D: choosing a section plays the pick-up', s.entering && !s.world); await t.skip(8); s = await t.stats();
    check('3D: the pick-up ends at the timeline', s.world && s.view === 'experience' && s.page === 0 && !s.entering);
    await t.page.keyboard.press('ArrowRight'); await t.skip(4); check('3D: right arrow goes to the next stop', (await t.stats()).page === 1);
    await t.page.keyboard.press('ArrowLeft'); await t.page.keyboard.press('ArrowLeft'); await t.skip(4); check('3D: left arrow goes round to the last stop', (await t.stats()).page > 1);
    for (const name of ['about', 'projects', 'services', 'contact']) {
      await t.page.click(`.bar a[href="#${name}"]`); await t.page.waitForTimeout(60); await t.skip(5);
      s = await t.stats(); check(`3D: menu opens ${name}`, s.view === name && s.world && s.moving === 0);
    }
    const mail = await t.page.getAttribute('#panel-links a', 'href'); check('3D: contact shows a working email link', mail?.startsWith('mailto:'));
    await t.page.keyboard.press('Escape'); for (let i = 0; i < 5; i++) { await t.page.waitForTimeout(60); await t.skip(1); } s = await t.stats(); check('3D: Escape takes the headset off', s.view === 'home' && !s.world);
    await t.page.evaluate(() => window.portfolioDesk.draw()); await t.page.mouse.click(600, 415); await t.page.waitForTimeout(60); await t.skip(1); check('3D: clicking the headset starts the pick-up', (await t.stats()).entering);
    await t.page.click('[data-skip]'); await t.skip(4); s = await t.stats(); check('3D: Skip goes straight in', s.world && s.view === 'experience');
    check('3D: no errors', !t.errors.length, t.errors.join('; ')); await t.close();
  },
  async function changesOfMind() {
    const t = await open('?view=desk'); await t.desk(); let s;
    await t.page.click('.bar a[href="#about"]'); await t.page.waitForTimeout(60); await t.skip(1); await t.page.click('.bar a[href="#projects"]'); await t.page.waitForTimeout(60); await t.skip(9); s = await t.stats(); check('3D: changing your mind on the way in works', s.view === 'projects' && s.world);
    await t.page.click('.bar a[href="#about"]'); await t.page.goBack(); await t.page.waitForTimeout(60); await t.skip(5); check('3D: the Back button works', (await t.stats()).view === 'projects');
    await t.page.setViewportSize({ width: 500, height: 900 }); await t.skip(1); check('3D: survives a resize', (await t.stats()).view === 'projects');
    const size = await t.size(); check('3D: no errors', !t.errors.length, t.errors.join('; ')); check('3D: under 3.6 MB in all', size > 5e5 && size < 3.6e6, `${Math.round(size / 1024)} KB`);
    await t.close();
  },
  async function scrolling() {
    const t = await open('?view=desk', { viewport: { width: 640, height: 360 } }); await t.desk();
    const roll = async (px, n) => { for (let i = 0; i < n; i++) { await t.page.evaluate((x) => window.portfolioDesk.scroll(x), px); await t.skip(0.05); } };
    await roll(100, 8); let s = await t.stats(); check('scroll: plays the pick-up on the desk', s.entering && s.at > 1.5); await roll(-100, 9); await t.skip(3); s = await t.stats(); check('scroll: back again puts the headset down', !s.entering && !s.world && s.view === 'home');
    await roll(100, 8); await t.skip(9); s = await t.stats(); check('scroll: left alone, it carries on inside', s.world && s.view === 'experience' && s.page === 0);
    await roll(100, 5); s = await t.stats(); check('scroll: rides between two stops', s.at > 0.2 && s.at < 0.8); await roll(-100, 5); await t.skip(0.5); check('scroll: and back', (await t.stats()).at < 0.05);
    await roll(100, 6); await t.skip(4); s = await t.stats(); check('scroll: settles on the next stop', s.page === 1 && s.at === 1 && s.moving === 0);
    await t.page.evaluate(() => window.portfolioDesk.seek(15)); await roll(120, 5); await t.skip(5); s = await t.stats(); check('scroll: past the last stop is the next section', s.view === 'projects' && s.page === 0);
    await roll(-120, 5); await t.skip(5); s = await t.stats(); check('scroll: back returns to the last stop', s.view === 'experience' && s.page === 15);
    await t.page.evaluate(() => window.portfolioDesk.seek(0)); await t.skip(1); await roll(-120, 5); await t.skip(8); s = await t.stats(); check('scroll: before the first stop, the headset comes off', s.view === 'home' && !s.world && !s.entering); check('scroll: no errors', !t.errors.length, t.errors.join('; '));
    await t.close();
  },
  async function withoutThePerson() {
    const t = await open('?view=desk', {}, (p) => p.route('**/person.bin', (r) => r.abort())); await t.desk();
    await t.page.click('.bar a[href="#about"]'); await t.page.waitForTimeout(60); await t.skip(6); const s = await t.stats(); check('3D: still goes in if the person fails to load', !s.person && s.world && s.view === 'about'); await t.close();
  },
  async function withoutTheWorld() {
    const t = await open('?view=desk', {}, (p) => p.route('**/minibus.bin', (r) => r.abort())); await t.page.waitForFunction(() => !document.documentElement.classList.contains('desk'), null, { timeout: 30000 }); check('3D: falls back to simple if the world fails to load', await t.page.isVisible('main h1')); await t.close();
  },
  async function headsetOnPhone() {
    const t = await open('?view=desk#services', { viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true }); await t.desk(); let s = await t.stats();
    check('phone: a link goes straight to its section', s.view === 'services' && s.world);
    await t.page.click('[data-step="1"]'); await t.skip(3); check('phone: next shows the second card', (await t.stats()).page === 1);
    const off = await t.page.evaluate(() => [...document.querySelectorAll('.bar a, #panel button:not([hidden]), .tools button')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.left < 0 || r.right > innerWidth || r.height < 38 && !e.matches('.wordmark')); }).length);
    check('phone: controls fit and are large enough to tap', off === 0, `${off} problems`); check('phone: no errors', !t.errors.length, t.errors.join('; '));
    await t.page.click('[data-simple]'); check('phone: simple version opens', await t.page.isVisible('main h1'));
    await t.page.click('[data-open-desk]'); await t.page.waitForSelector('html.ready'); check('phone: 3D version reopens', await t.page.isVisible('#stage canvas'));
    await t.close();
  },
  async function simpleVersion() {
    const t = await open('?view=simple', { viewport: { width: 360, height: 740 } });
    await t.page.waitForLoadState('networkidle');
    check('simple: does not download the 3D code', !(await t.page.evaluate(() => performance.getEntriesByType('resource').some((r) => /three|js\/desk|models/.test(r.name)))), `${Math.round((await t.size()) / 1024)} KB`);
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
const only = process.argv[3];                    // an optional test name, to run just that one
await Promise.all(tests.filter((t) => !only || t.name === only).map((t) => t().catch((e) => check(t.name, false, e.message.split('\n')[0]))));
await browser.close();
console.log(failed ? `${failed} failed` : 'all passed'); process.exit(failed ? 1 : 0);
