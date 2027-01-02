// The visit: a headset on a desk, a person who puts it on, and the world inside it. This file moves the camera and connects the page controls.
// Scrolling is the play button: it moves one position forward or back, and everything on screen follows from that position.
import {
  ACESFilmicToneMapping, AmbientLight, BoxGeometry, Color, EffectComposer, HalfFloatType, HemisphereLight, Mesh, MeshBasicMaterial, NeutralToneMapping, OutputPass, PCFShadowMap,
  PerspectiveCamera, PMREMGenerator, PointLight, Raycaster, RenderPass, Scene, ShaderPass, SpotLight, UnrealBloomPass, Vector2, Vector3, WebGLRenderer, WebGLRenderTarget,
} from '../../vendor/three.min.js';
import * as props from './props.js';
import { choreograph, T } from './choreography.js';
import { createHeadset, stand } from './headset.js';
import { CARD, createInside, listsOf, SECTIONS } from './inside.js';
import { picture } from './models.js';
import { createOutside } from './outside.js';
import { createPerson } from './person.js';
import { sound } from './sound.js';

const FOV = 32, TAN = Math.tan((FOV / 2) * (Math.PI / 180));
const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const txt = (el) => el?.textContent.trim().replace(/\s+/g, ' ') ?? '';
const smooth = (a, b, t) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

// All wording comes from index.html.
function readContent() {
  return {
    name: txt($('main h1')), roles: $$('#roles li').map(txt),
    about: $$('[data-screen]').map((d) => ({ title: d.dataset.screen, paragraphs: $$('p', d).map(txt) })),
    sheets: $$('[data-sheet]').map((d) => ({ title: d.dataset.sheet, entries: $$('li', d).map((li) => ({ time: txt($('time', li)), title: txt($('h3', li)), text: txt($('p', li)) })) })),
    projects: $$('#projects article').map((a) => ({ art: a.dataset.art, title: txt($('h3', a)), body: txt($('p', a)), stack: txt($('.stack', a)), link: $('a', a) })),
    services: $$('#services article').map((a) => ({ title: txt($('h3', a)), text: txt($('p', a)) })),
    contacts: $$('.contacts li').map((li) => ({ label: txt($('span', li)), value: txt($('a,b', li)), link: $('a', li) })),
  };
}

const loadImage = (src) => new Promise((done) => { const i = new Image(); i.onload = () => done(i); i.onerror = () => done(null); i.src = src; });

export async function createDesk(stage) {
  const content = readContent();
  const [portrait, night, lamps, wood, plaster] = await Promise.all([
    loadImage($('.intro img').src), picture('room/night.webp'), picture('room/night-lights.webp'), picture('room/wood.webp', { repeat: true }), picture('room/plaster.webp', { colour: false, repeat: true }),
    ...['700 20px Barlow', '500 20px Barlow'].map((f) => document.fonts.load(f).catch(() => {})),
  ]);

  const small = Math.min(innerWidth, innerHeight) < 600 || matchMedia('(pointer: coarse)').matches;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const renderer = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = ACESFilmicToneMapping; renderer.toneMappingExposure = 1.3;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap;
  stage.replaceChildren(renderer.domElement);

  const scene = new Scene(), camera = new PerspectiveCamera(FOV, 1, 0.1, 1700);
  scene.background = new Color(0x080504);

  // Tiny boxes of light, used only for reflections: one for the room, one for the world inside.
  const pmrem = new PMREMGenerator(renderer);
  const reflect = (boxes) => {
    const env = new Scene();
    for (const [c, size, p] of boxes) { const m = new Mesh(new BoxGeometry(...size), new MeshBasicMaterial({ color: new Color(...c) })); m.position.set(...p); env.add(m); }
    return pmrem.fromScene(env, 0.05).texture;
  };
  scene.environment = reflect([[[5, 2.6, 1.1], [3, 2, 0.1], [-4, 4, 2]], [[0.35, 0.5, 0.95], [6, 4, 0.1], [0, 3, -6]], [[0.7, 0.42, 0.25], [12, 0.1, 12], [0, 7, 0]], [[1.5, 1.1, 0.8], [5, 0.5, 0.1], [1, 4.5, 6]]]);
  scene.environmentIntensity = 0.42;

  // ---- The room ----
  const win = { l: -9.6, r: 9.6, b: 0.6, t: 12.4 }, WALL = -9.5;
  const room = props.room(win, WALL, { wood, plaster }); room.position.z = WALL; scene.add(room);
  const outside = createOutside(win.r - win.l, win.t - win.b, { night, lamps });
  outside.group.position.set((win.l + win.r) / 2, (win.b + win.t) / 2, WALL - 4.3); outside.group.children[0].scale.setScalar(1.35);
  scene.add(outside.group);

  const headset = createHeadset(content.roles), rest = new Vector3(0, 1.86, 1.05), base = stand(wood);
  headset.group.position.copy(rest); headset.group.rotation.x = -0.06; base.position.set(0, 0, 0.15);
  const lamp = props.lamp(); lamp.position.set(-5.3, 0, -0.6);
  const plant = props.plant(); plant.position.set(-8.6, 0, -0.9);
  const mug = props.mug(); mug.position.set(2.9, 0, 1.6); mug.rotation.y = -0.5;
  const books = props.books(); books.position.set(7.0, 0, -0.9); books.rotation.y = -0.22;
  const photo = props.photo(portrait); photo.scale.setScalar(0.86); photo.position.set(7.0, books.userData.top + 0.01, -1.1); photo.rotation.set(-0.14, -0.24, 0);
  const bus = props.toyBus(); bus.position.set(4.9, 0, 2.3); bus.rotation.y = 0.35;
  const shade = props.groundShadow(3.6, 3.2); shade.position.set(0, 0.012, 0.2);
  scene.add(headset.group, base, shade, lamp, plant, mug, books, photo, bus);

  const glassGlow = new PointLight(0xffa060, 3, 7, 1.8); glassGlow.position.set(0, 2, 2.6);
  const roomFill = new PointLight(0xffc596, 62, 44, 1.5); roomFill.position.set(5, 9, 13);
  const wallWash = new PointLight(0xffbd8a, 52, 22, 1.6); wallWash.position.set(-13, 7, -5);
  const key = new SpotLight(0xffd2a6, 150, 34, 0.5, 0.9, 1.4); key.position.set(-8, 12.5, 9); key.target.position.set(0, 5, -4);
  const rim = new SpotLight(0x7fa0ff, 170, 30, 0.6, 0.9, 1.4); rim.position.set(8, 11, -8.2); rim.target.position.set(0, 6.5, -4.4);
  const sky = new HemisphereLight(0x5a6fa8, 0x3a2010, 0.55);
  scene.add(glassGlow, roomFill, wallWash, key, key.target, rim, rim.target, sky, new AmbientLight(0xffc79a, 0.16));

  // ---- The world inside, and the person. Both arrive while the visitor looks at the desk. ----
  const lists = listsOf(content);
  let act = null, person = null, inside = null, boards = [];
  const personHere = createPerson().then(async (p) => {
    person = p; p.group.visible = false; scene.add(p.group);
    const pose = choreograph(p, headset, rest); act = pose; pose.pose(0); p.group.position.x = -40;
    headset.group.position.copy(rest); headset.group.rotation.set(-0.06, 0, 0); shadows = 2;
    // Prepare the graphics card for the skin, hair and suit now, so the walk in does not stutter.
    renderer.setRenderTarget(composer?.readBuffer ?? null); const ready = renderer.compileAsync(p.group, camera, scene); renderer.setRenderTarget(null); await ready;
  }).catch((err) => console.warn('The person could not be loaded; going straight in.', err));
  const worldHere = createInside(lists, { name: content.name, small, pmrem }).then(async (made) => {
    // Prepare the graphics card now, so that nothing stutters on arrival.
    renderer.toneMapping = NeutralToneMapping; const ready = renderer.compileAsync(made.scene, camera); renderer.toneMapping = ACESFilmicToneMapping; await ready; pmrem.dispose(); inside = made;
    boards = made.cards.map((c) => ({ object: c.mesh, label: c.item.title, action: () => { if (c.section !== view) go(c.section); else if (c.i === page) step(1); else show(view, c.i); } }));
  });
  const arriving = Promise.all([personHere, worldHere]).then(() => { headset.state.progress = 1; headset.state.ready = true; });

  // ---- Movement ----
  const tweens = new Set();
  function tween(seconds, step) {
    if (calm.matches) { step(1); shadows = 2; return Promise.resolve(); }
    return new Promise((done) => tweens.add({ t: 0, seconds, step, done }));
  }
  let shadows = 2;

  // ---- Views ----
  const V = (x, y, z) => new Vector3(x, y, z);
  const upright = () => camera.aspect < 0.9;
  // Frames a box of w by h centred on c, seen along n. `across` slides the box sideways on wide screens.
  function frameOn(c, n, w, h, across = 0, dy = 0) {
    const d = Math.max(h / 2 / TAN, w / 2 / (TAN * camera.aspect)), out = n.clone().normalize(), side = V(0, 1, 0).cross(out).normalize();
    const look = c.clone().addScaledVector(side, across * 2 * d * TAN * camera.aspect); look.y += dy * 2 * d * TAN;
    return { look, pos: look.clone().addScaledVector(out, d), d };
  }
  let view = 'home', page = 0, cam = null, camK = null, running = false, world = false;
  const homeFrame = () => (upright() ? frameOn(V(0, 2.3, 0.6), V(0.04, 0.16, 1), 3.3, 5.4) : frameOn(V(0, 2.55, 0.4), V(0.05, 0.13, 1), 9.4, 5.6));
  function cardFrame(section, i) {
    const c = inside.spots[section][i], route = section === 'experience';
    if (upright()) return frameOn(c.at, c.normal, CARD.w * 1.07, CARD.h * 1.9, 0, -0.035);
    return frameOn(c.at, c.normal, CARD.w, CARD.h * 1.42, route ? (i % 2 ? -0.21 : 0.21) : 0, route ? 0.0 : -0.01);
  }

  // ---- The journey: where the visitor is in a section. 2 is the third card, 2.5 is half way to the fourth. ----
  let place = 0, goal = 0, scrolling = false, idle = 0, heading = 1, flying = false;
  const last = () => lists[view].length - 1;
  function journeyFrame() {
    const i = Math.min(last(), Math.max(0, Math.floor(place))), u = place - i, a = cardFrame(view, i);
    if (u < 0 || i === last()) { a.pos.addScaledVector(a.pos.clone().sub(a.look).normalize(), Math.abs(u) * 5); return a; }
    const e = inside.travel(u); if (e < 1e-5) return a;
    const b = cardFrame(view, i + 1), f = { pos: a.pos.lerp(b.pos, e), look: a.look.lerp(b.look, e), d: a.d + (b.d - a.d) * e };
    if (view === 'experience') { const k = smooth(0, 0.3, e) * smooth(1, 0.7, e), c = inside.chase(upright()); f.pos.lerp(c.pos, k); f.look.lerp(c.look, k); f.d += (5 - f.d) * k; }     // drop in behind the bus
    else f.pos.addScaledVector(f.pos.clone().sub(f.look).normalize(), Math.sin(Math.PI * e) * 1.5);
    return f;
  }
  const target = () => (view === 'home' ? homeFrame() : journeyFrame());
  function travel(dt) {
    if (!world || view === 'home') return;
    const gap = goal - place;
    if (calm.matches) place = goal = Math.round(goal);
    else if (scrolling) {
      place += gap * (1 - Math.exp(-dt / 0.12)); idle += dt;
      // Left between two cards, the ride carries on to the one the visitor was heading for.
      if (idle > 0.9) { const from = heading > 0 ? Math.floor(goal) : Math.ceil(goal), on = Math.abs(goal - from) > 0.16; goal = Math.min(last(), Math.max(0, from + (on ? heading : 0))); scrolling = false; }
    } else if (gap) { const most = dt * (view === 'experience' ? 0.36 : 0.75) * Math.max(1, Math.abs(gap)); place = Math.abs(gap) <= most ? goal : place + Math.sign(gap) * most; }
    inside.place(view, place); const near = Math.min(last(), Math.max(0, Math.round(place)));
    if (near !== page) { page = near; inside.show(view, page, now); drawPanel(); }
    if (!flying) cam = journeyFrame();
  }
  function moveCamera(seconds = 1.7) {
    const token = (camK = {}), a = cam ?? target(), far = a.pos.distanceTo(target().pos); flying = true;
    const from = { look: a.look.clone(), pos: a.pos.clone(), d: a.d }, lift = Math.min(16, far * 0.1);
    return tween(seconds + Math.min(1.6, far * 0.012), (k) => {
      if (camK !== token) return;
      const b = target(), e = ease(k), swell = Math.sin(Math.PI * e) * lift;
      cam = { look: from.look.clone().lerp(b.look, e), pos: from.pos.clone().lerp(b.pos, e), d: from.d + (b.d - from.d) * e };
      cam.pos.y += swell; cam.look.y += swell * 0.55; if (!world) cam.pos.z += swell; if (k === 1) flying = false;
    });
  }

  // ---- Going in and coming out ----
  // `ride.t` is the moment in the pick-up scene: 0 is the headset on the desk, T.end is inside the glass. It plays in both directions.
  const flood = $('#flood'), skipButton = $('[data-skip]');
  const setFlood = (v) => { flood.style.opacity = v; };
  let ride = null, visits = 0, fade = null;
  function rideCamera(t) {
    const tall = upright(), h = homeFrame(), wide = tall ? 1.5 : 1;
    if (!act) { const k = smooth(4.4, T.end, t), at = rest.clone().add(V(0, 0, 0.6)); cam = { pos: h.pos.clone().lerp(at, k), look: h.look.clone().lerp(rest, k), d: 2 }; return; }
    // Pull back to meet the person, drift round while they lift the headset, then fly into the glass.
    const a = { p: h.pos, l: h.look }, b = { p: V(2.6, 5.6, 15 * wide), l: V(-0.4, 4.75, -1.6) }, m = { p: V(1.2, 4.6, 12.5 * wide), l: V(0, 4.5, -1.6) }, c = { p: V(-3.2, 6.4, 9.6 * wide), l: V(0, 5.9, -3.2) };
    const g = headset.group, face = g.position, out = V(0, 0, 1).applyQuaternion(g.quaternion), d = { p: face.clone().addScaledVector(out, 6.2 * wide).add(V(-1.1, 0.1, 0)), l: face.clone() }, e = { p: face.clone().addScaledVector(out, 0.55), l: face.clone() };
    const keys = [[0, a], [1.75, b], [3.0, m], [4.2, c], [5.1, d]]; let p = a.p.clone(), l = a.l.clone();
    for (let i = 1; i < keys.length; i++) { const k = smooth(keys[i - 1][0], keys[i][0], t); p.lerp(keys[i][1].p, k); l.lerp(keys[i][1].l, k); }
    const z = smooth(4.95, T.end, t); p.lerp(e.p, z * z); l.lerp(e.l, z);
    cam = { pos: p, look: l, d: p.distanceTo(l) * 0.35 };
  }
  function startRide(t, to, scrolled) {
    if (!ride) { ride = { t: act ? t : Math.max(4.4, t), goal: to, scrolled, idle: 0, way: 1, rate: 1 }; camK = null; flying = false; panel.hidden = true; document.body.classList.add('entering'); if (person) person.group.visible = true; showRide(); }
    ride.goal = to; ride.scrolled = scrolled; ride.idle = 0; skipButton.hidden = to < T.end || scrolled; return ride;
  }
  function showRide() { act?.pose(ride.t); rideCamera(ride.t); headset.state.glow = smooth(4.3, 5.7, ride.t); setFlood(smooth(5.55, T.end, ride.t)); shadows = 2; }
  function playRide(dt) {
    if (!ride || (ride.goal > ride.t && ride.t > 5.2 && !inside)) return;
    const gap = ride.goal - ride.t;
    if (ride.scrolled) { ride.t += gap * (1 - Math.exp(-dt / 0.12)); ride.idle += dt; if (ride.idle > 0.9) { ride.scrolled = false; ride.rate = 1; ride.goal = ride.way > 0 && ride.t > 0.35 ? T.end : 0; } }
    else ride.t = Math.abs(gap) <= dt * ride.rate ? ride.goal : ride.t + Math.sign(gap) * dt * ride.rate;
    if (ride.t > T.end - 0.02 && ride.goal === T.end) { if (view === 'home') { view = 'experience'; page = 0; remember('experience'); } arrive(true); return; }
    if (ride.t < (act ? 0.02 : 4.42) && ride.goal <= 0.02) { endRide(); settle(); setFlood(0); cam = homeFrame(); drawPanel(); return; }
    showRide();
  }
  function endRide() { ride = null; skipButton.hidden = true; document.body.classList.remove('entering'); }
  async function enter() {
    visits++; sound.play('click'); const wanted = (waiting = {});
    if (!headset.state.ready) await arriving; if (waiting !== wanted || view === 'home' || world) return;
    startRide(0, T.end, false).rate = visits > 1 ? 1.45 : 1;
  }
  let waiting = null;
  async function arrive(gently) {
    const wanted = (waiting = {}); if (!inside) await worldHere; if (waiting !== wanted || view === 'home') return;
    endRide(); world = true; document.body.classList.add('inside');
    if (person) person.group.visible = false; headset.state.glow = 0;
    place = goal = page; scrolling = false; inside.show(view, page, now); inside.place(view, place, true);
    const t = target(); setFlood(gently ? 1 : 0); drawPanel();
    if (!gently) { cam = t; flying = false; return; }
    sound.play('open'); quiet = performance.now() + 700;
    cam = { look: t.look.clone().add(V(0, 1.5, 0)), pos: t.pos.clone().addScaledVector(t.pos.clone().sub(t.look).setY(0).normalize(), 13).add(V(0, 5, 0)), d: t.d };
    moveCamera(2.4); const token = (fade = {}); tween(1.3, (k) => { if (fade === token) setFlood(1 - ease(k)); });
  }
  // Out of the glass, then the pick-up scene backwards. `scrolled` leaves the visitor in charge of it.
  async function leave(scrolled = false) {
    const token = (fade = {}); waiting = null;
    if (!world) { if (ride) startRide(0, 0, false).rate = 2.6; else moveCamera(1.1); return; }
    await tween(0.4, (k) => { if (fade === token) setFlood(k); });
    if (fade !== token || view !== 'home') return;
    world = false; document.body.classList.remove('inside'); quiet = performance.now() + 250;
    if (calm.matches) { settle(); setFlood(0); cam = homeFrame(); return; }
    const r = startRide(T.end - 0.03, scrolled ? T.end - 0.5 : 0, scrolled); r.rate = 1.7; r.way = -1;
  }
  function settle() { if (person) person.group.visible = false; headset.group.position.copy(rest); headset.group.rotation.set(-0.06, 0, 0); headset.state.glow = 0; shadows = 2; }

  // ---- Scrolling ----
  let quiet = 0, stepped = 0;                    // `quiet` ignores the tail of a scroll that has just changed the scene
  const remember = (name) => { try { history.replaceState(null, '', `#${name}`); } catch { /* some viewers do not allow it */ } };
  function scrollBy(px) {
    if (!running || performance.now() < quiet || !px) return;
    if (calm.matches) { if (view !== 'home' && Math.abs(px) > 8 && performance.now() - stepped > 650) { stepped = performance.now(); step(Math.sign(px)); } return; }
    if (view === 'home') {
      if (world || !headset.state.ready || (!ride && px < 0)) return;
      const r = ride ?? startRide(0, 0, true); r.scrolled = true; r.idle = 0; r.way = Math.sign(px); skipButton.hidden = true; r.goal = Math.min(T.end, Math.max(0, (Math.abs(r.goal - r.t) > 1.2 ? r.t : r.goal) + (px / 1700) * T.end)); return;
    }
    if (!world || flying) return;
    if (!scrolling) goal = place;
    const end = last(), edge = goal < 0 || goal > end; heading = Math.sign(px); scrolling = true; idle = 0; goal += (px / (view === 'experience' ? 950 : 700)) * (edge ? 0.45 : 1);
    const k = SECTIONS.indexOf(view), beyond = goal > end + 0.3 ? 1 : goal < -0.3 ? -1 : 0; goal = Math.min(end + 0.34, Math.max(-0.34, goal)); if (!beyond) return;
    // Past the last card is the next section; before the first stop, the headset comes off.
    const next = SECTIONS[k + beyond]; quiet = performance.now() + 900; scrolling = false;
    if (next) { remember(next); show(next, beyond > 0 ? 0 : lists[next].length - 1); } else if (beyond < 0) { remember('home'); show('home', 0, true); } else goal = end;
  }

  // ---- Page controls ----
  const panel = $('#panel'), title = $('#panel-title'), links = $('#panel-links'), hint = $('#hint');
  const count = () => (view === 'home' ? 1 : lists[view].length);
  function drawPanel() {
    panel.hidden = view === 'home' || !!ride || !world;
    $$('[data-step]', panel).forEach((b) => { b.hidden = count() < 2; });
    if (view !== 'home' && inside) { const c = inside.label(view, page); title.textContent = count() > 1 ? `${view === 'experience' ? c.group : c.title}, ${c.count}` : c.group; title.setAttribute('aria-label', [c.time, c.title, c.count].filter(Boolean).join(', ')); }
    const list = view === 'projects' ? [content.projects[page].link] : view === 'contact' ? content.contacts.map((c) => c.link).filter(Boolean) : [];
    links.replaceChildren(...list.map((a, i) => {
      const b = document.createElement('a'); b.href = a.href; b.rel = 'noopener'; b.textContent = view === 'contact' ? content.contacts[i].label : txt(a); return b;
    }));
    $$('.bar nav a').forEach((a) => (a.hash === `#${view}` ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  }
  function show(next, at = 0, scrolled = false) {
    if (!SECTIONS.includes(next)) next = 'home';
    const changed = next !== view; if (!changed && at === page && next !== 'home') { goal = at; scrolling = false; drawPanel(); return; }
    const near = !changed && world && Math.abs(at - place) < 2.5 && !calm.matches;
    view = next; hint.style.opacity = 0;
    if (view === 'home') { page = 0; if (changed) leave(scrolled); drawPanel(); return; }
    if (near) { goal = at; scrolling = false; return; }                       // drive there
    page = at; fade = null;
    if (world) { setFlood(0); place = goal = at; scrolling = false; inside.show(view, page, now); inside.place(view, place, true); drawPanel(); moveCamera(changed ? 2.4 : 1.6); return; }
    drawPanel();
    if (ride) { startRide(0, T.end, false).rate = 1.3; return; }               // already on the way in: they will arrive at the new choice
    if (calm.matches || !started) { arrive(started); return; }
    enter();
  }
  function step(by) { const n = count(); if (n < 2 || ride || !world) return; const from = scrolling ? page : Math.round(goal); show(view, (from + by + n) % n); sound.play('click'); }
  const go = (name) => { if (location.hash !== `#${name}`) location.hash = name; else route(); };
  const route = () => { if (running) show(location.hash.slice(1) || 'home'); };
  const skipIn = () => { if (ride && view !== 'home') arrive(true); };

  // ---- Lights ----
  let power = 1, started = false;
  const lightsButton = $('[data-lights]');
  function toggleLights() {
    if (world) return;
    const on = power < 0.5, a = power, b = on ? 1 : 0;
    lightsButton.setAttribute('aria-pressed', String(!on)); sound.play('click');
    tween(on ? 0.9 : 0.35, (k) => { const flick = on && k < 0.8 ? (Math.sin(k * 60) > 0.2 ? 0.75 : 0.15) : 1; setPower((a + (b - a) * k) * (k === 1 ? 1 : flick)); });
  }
  function setPower(v) {
    power = v; lamp.userData.setPower(v); outside.setPower(v);
    roomFill.intensity = 6 + 56 * v; wallWash.intensity = 52 * v; key.intensity = 14 + 136 * v; scene.environmentIntensity = 0.13 + 0.29 * v;
  }
  setPower(1);

  function driveBus() {
    if (bus.userData.driving) return;
    bus.userData.driving = true;
    const start = bus.position.clone(), angle = bus.rotation.y;
    tween(3.4, (k) => {
      const a = ease(k) * Math.PI * 2;
      bus.position.set(start.x + Math.sin(a) * 0.95, 0, start.z + (1 - Math.cos(a)) * 0.32);
      bus.rotation.y = k === 1 ? angle : angle - Math.sin(a) * 0.5; shadows = 2;
    }).then(() => { bus.userData.driving = false; });
  }

  // ---- Pointer ----
  const things = [
    [headset.group, 'Put on the headset', () => go('experience')], [base, 'Put on the headset', () => go('experience')], [photo, 'About me', () => go('about')], [books, 'What I do', () => go('services')], [lamp, 'Lamp', toggleLights], [bus, 'Start the bus', driveBus],
  ].map(([object, label, action]) => ({ object, label, action }));
  const ray = new Raycaster(), pointer = new Vector2(9, 9), drift = new Vector2();
  let hovered = null, down = null, moved = true;
  function pick() {
    if (ride || (world && !inside)) return null;
    ray.setFromCamera(pointer, camera); const list = world ? boards : things;
    const hit = ray.intersectObjects(list.map((t) => t.object), true)[0]; if (!hit || (world && hit.distance > 60)) return null;
    return list.find((t) => { let o = hit.object; while (o && o !== t.object) o = o.parent; return o; });
  }
  const el = renderer.domElement;
  const place_ = (e) => { pointer.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2); moved = true; hint.style.transform = `translate(${Math.min(e.clientX + 16, innerWidth - 190)}px, ${e.clientY + 18}px)`; };
  el.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') { place_(e); return; }
    if (!down || e.pointerId !== down.id) return;
    const dy = e.clientY - down.last; down.last = e.clientY; down.drag ||= Math.abs(e.clientY - down.y) > 10 && Math.abs(e.clientY - down.y) > Math.abs(e.clientX - down.x);
    if (down.drag) scrollBy(-dy * 2.4);
  });
  el.addEventListener('pointerleave', () => { pointer.set(9, 9); moved = true; });
  el.addEventListener('pointercancel', () => { down = null; });
  el.addEventListener('pointerdown', (e) => { if (!down || e.isPrimary) down = { x: e.clientX, y: e.clientY, last: e.clientY, id: e.pointerId, drag: false }; });
  el.addEventListener('pointerup', (e) => {
    if (!down) return;
    const dx = e.clientX - down.x, dy = e.clientY - down.y, dragged = down.drag; down = null;
    if (dragged) { idle = Math.max(idle, 0.75); if (ride) ride.idle = Math.max(ride.idle, 0.75); return; }
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) { step(dx < 0 ? 1 : -1); return; }
    if (Math.hypot(dx, dy) > 12) return;
    if (ride) { skipIn(); return; } place_(e); pick()?.action();
    if (e.pointerType !== 'mouse') pointer.set(9, 9);
  });
  el.addEventListener('wheel', (e) => { e.preventDefault(); if (!e.ctrlKey) scrollBy(Math.max(-260, Math.min(260, e.deltaY * (e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? innerHeight : 1)))); }, { passive: false });
  addEventListener('keydown', (e) => {
    if (!running || e.ctrlKey || e.metaKey || e.altKey) return;
    if (ride && view !== 'home' && (e.key === 'Escape' || e.key === 'Enter' && document.activeElement === document.body)) { e.preventDefault(); skipIn(); } else if (e.key === 'Escape') go('home');
    else if (['ArrowRight', 'ArrowDown', 'PageDown'].includes(e.key)) step(1); else if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(e.key)) step(-1);
  });
  addEventListener('hashchange', route);
  // In 3D, a click on the current section link goes back to its first page.
  $$('.bar a').forEach((a) => a.addEventListener('click', (e) => { if (running) { e.preventDefault(); go(a.hash.slice(1)); } }));
  $$('[data-step]').forEach((b) => b.addEventListener('click', () => step(Number(b.dataset.step))));
  $('[data-back]').addEventListener('click', () => go('home'));
  skipButton.addEventListener('click', skipIn);
  lightsButton.addEventListener('click', toggleLights);
  const soundButton = $('[data-sound]');
  soundButton.addEventListener('click', () => { sound.toggle(); soundButton.setAttribute('aria-pressed', String(sound.on)); soundButton.textContent = sound.on ? 'Sound on' : 'Sound off'; });

  // ---- Drawing ----
  let composer = null, pass, bloom, finish, ratio = Math.min(devicePixelRatio, small ? 1.5 : 1.75);
  if (!small) {
    composer = new EffectComposer(renderer, new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 4 }));
    composer.addPass((pass = new RenderPass(scene, camera)));
    composer.addPass((bloom = new UnrealBloomPass(new Vector2(1, 1), 0.26, 0.65, 1.0)));
    composer.addPass(new OutputPass());
    composer.addPass((finish = new ShaderPass({
      uniforms: { tDiffuse: { value: null }, time: { value: 0 } },
      vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform sampler2D tDiffuse; uniform float time; varying vec2 v;
        void main(){ vec3 c=texture2D(tDiffuse,v).rgb; vec2 p=v-.5; c*=1.-dot(p,p)*.62;
          c+=(fract(sin(dot(gl_FragCoord.xy+fract(time)*61.,vec2(12.9898,78.233)))*43758.5453)-.5)*.028; gl_FragColor=vec4(c,1.); }`,
    })));
  }
  function resize() {
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
    renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight, false);
    composer?.setPixelRatio(ratio); composer?.setSize(innerWidth, innerHeight);
    camK = null; flying = false; if (ride) rideCamera(ride.t); else cam = world || view === 'home' ? target() : homeFrame(); drawPanel();
  }
  addEventListener('resize', () => { if (running) resize(); });

  let now = 0, lastFrame = 0, slow = 0, frames60 = 0;
  const right = new Vector3(), up = new Vector3();
  function advance(dt) {
    now += dt; playRide(dt); travel(dt);
    for (const t of [...tweens]) {
      t.t += dt; if (t.t < 0) continue;
      const k = Math.min(1, t.t / t.seconds); t.step(k);
      if (k === 1) { tweens.delete(t); t.done(); }
    }
  }
  function frame() {
    renderer.info.autoReset = false; renderer.info.reset();
    const stamp = performance.now(), raw = (stamp - lastFrame) / 1000, dt = Math.min(raw, 0.05);
    lastFrame = stamp; advance(dt);
    if (!headset.state.ready) headset.state.progress = Math.min(0.94, headset.state.progress + dt * 0.35);
    // Lower the resolution, then drop the glow, if the device cannot keep up.
    if (++frames60 > 40 && raw < 0.5) { slow = slow * 0.95 + raw * 0.05; if (slow > 0.034 && frames60 % 60 === 0) { if (ratio > 0.8) { ratio *= 0.8; resizeKeepingCamera(); } else if (composer) composer = null; } }

    const aim = pointer.x > 2 || calm.matches ? [0, 0] : [pointer.x, pointer.y];
    drift.x += (aim[0] - drift.x) * dt * 2.5; drift.y += (aim[1] - drift.y) * dt * 2.5;
    camera.position.copy(cam.pos); camera.lookAt(cam.look);
    right.setFromMatrixColumn(camera.matrix, 0); up.setFromMatrixColumn(camera.matrix, 1);
    const sway = cam.d * 0.028, breathe = calm.matches ? 0 : Math.sin(now * 0.4) * 0.12;
    camera.position.addScaledVector(right, (drift.x + breathe) * sway).addScaledVector(up, drift.y * sway * 0.6);
    camera.lookAt(cam.look); camera.updateMatrixWorld();

    if (moved) {
      moved = false; const hit = pointer.x > 2 ? null : pick();
      if (hit !== hovered) { hovered = hit; el.style.cursor = hit ? 'pointer' : ''; hint.textContent = hit?.label ?? ''; hint.style.opacity = hit ? 1 : 0; }
    }
    if (world) { inside.update(now, dt, camera.position, cam.look); if (!small || frames60 % 2) shadows = Math.max(shadows, 1); }
    else { outside.update(now, dt); headset.update(now); glassGlow.intensity = 3 + headset.state.glow * 26; mug.userData.steam.material.uniforms.time.value = now; mug.userData.steam.lookAt(camera.position.x, mug.userData.steam.getWorldPosition(right).y, camera.position.z); }
    const stageScene = world ? inside.scene : scene; renderer.toneMapping = world ? NeutralToneMapping : ACESFilmicToneMapping; renderer.toneMappingExposure = world ? 1 : 1.3; if (camera.near !== (world ? 0.6 : 0.1)) { camera.near = world ? 0.6 : 0.1; camera.updateProjectionMatrix(); }

    renderer.shadowMap.autoUpdate = false; if (shadows > 0) { renderer.shadowMap.needsUpdate = true; shadows--; }
    if (composer) { finish.uniforms.time.value = now; pass.scene = stageScene; bloom.strength = world ? 0.11 : 0.26; bloom.threshold = world ? 1.25 : 1; composer.render(); } else renderer.render(stageScene, camera);
  }
  function resizeKeepingCamera() { renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight, false); composer?.setPixelRatio(ratio); slow = 0; }
  document.addEventListener('visibilitychange', () => { if (running) renderer.setAnimationLoop(document.hidden ? null : frame); });

  worldHere.catch((err) => { console.error('The world inside could not be loaded.', err); stage.dispatchEvent(new Event('failed')); });
  if (SECTIONS.includes(location.hash.slice(1))) await worldHere;

  return {
    start() {
      running = true; resize(); lastFrame = performance.now();
      const first = location.hash.slice(1);
      if (SECTIONS.includes(first) && view !== first) { started = false; route(); }     // a link straight to a section skips the opening
      else if (view === 'home') { const t = target(); cam = { look: t.look, pos: t.pos.clone().add(V(0, 1.4, 6)), d: t.d }; moveCamera(2.4); }
      started = true; renderer.setAnimationLoop(frame);
    },
    stop() { running = false; renderer.setAnimationLoop(null); sound.toggle(false); soundButton.setAttribute('aria-pressed', 'false'); soundButton.textContent = 'Sound off'; hint.style.opacity = 0; },
    // For checks: jump ahead so screenshots show finished moves.
    async skip(seconds) { for (let s = 0; s < seconds; s += 0.05) { advance(0.05); await null; await null; await null; } },
    freeze(on) { renderer.setAnimationLoop(on ? null : frame); }, draw() { lastFrame = performance.now(); moved = true; frame(); },
    stats: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, ratio, slow, view, page, world, entering: !!ride, at: ride ? ride.t : place, person: !!person, ready: headset.state.ready, moving: tweens.size + Number(!!ride) + Number(world && Math.abs(goal - place) > 1e-4) }),
    scroll: (px) => { quiet = 0; scrollBy(px); },
    seek: (at) => { place = goal = at; scrolling = false; inside.place(view, at, true); travel(0); },
  };
}
