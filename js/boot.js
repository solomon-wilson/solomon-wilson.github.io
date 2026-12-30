// Chooses between the 3D desk and the simple version, then loads the desk only when it is wanted.
// ?view=desk or ?view=simple forces a choice; the buttons remember it for the next visit.
const KEY = 'portfolio-view';
const root = document.documentElement;
const store = {
  get() { try { return localStorage.getItem(KEY); } catch { return null; } },
  set(v) { try { localStorage.setItem(KEY, v); } catch { /* private mode: the choice lasts for this page only */ } },
};

function hasWebGL() {
  try { return Boolean(document.createElement('canvas').getContext('webgl2')); } catch { return false; }
}

function preferred() {
  const forced = new URLSearchParams(location.search).get('view');
  if (forced === 'desk' || forced === 'simple') return forced;
  if (store.get()) return store.get();
  const net = navigator.connection;
  const slow = net && (net.saveData || /2g|3g/.test(net.effectiveType || ''));
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  return slow || calm ? 'simple' : 'desk';
}

function simple() {
  root.classList.remove('desk', 'ready');
  document.querySelector('#panel').hidden = true;
  document.querySelectorAll('main a, main button').forEach((el) => el.removeAttribute('tabindex'));
}

let desk;
async function open() {
  root.classList.add('desk');
  // The hidden text stays readable by screen readers, but keyboard users get the visible controls.
  document.querySelectorAll('main a, main button').forEach((el) => { el.tabIndex = -1; });
  try {
    desk ??= await (await import('./desk/main.js')).createDesk(document.querySelector('#stage'));
    if (!root.classList.contains('desk')) return;
    window.portfolioDesk = desk;
    document.querySelector('#stage').addEventListener('failed', () => { desk.stop(); simple(); }, { once: true });
    desk.start();
    root.classList.add('ready');
  } catch (err) {
    console.error('The 3D desk could not start; showing the simple version.', err);
    simple();
  }
}

const canRun = hasWebGL();
document.querySelectorAll('[data-open-desk]').forEach((b) => {
  b.hidden = !canRun;
  b.addEventListener('click', () => { store.set('desk'); scrollTo(0, 0); open(); });
});
document.querySelector('[data-simple]').addEventListener('click', () => {
  store.set('simple');
  desk?.stop();
  simple();
});
if (canRun && preferred() === 'desk') open();
