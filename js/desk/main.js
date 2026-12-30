// The visit: a headset on a desk, a person who puts it on, and the world inside it. This file moves the camera and connects the page controls.
import {
  ACESFilmicToneMapping, AmbientLight, BoxGeometry, Color, EffectComposer, HalfFloatType, HemisphereLight, Mesh, MeshBasicMaterial, OutputPass, PCFShadowMap,
  PerspectiveCamera, PMREMGenerator, PointLight, Raycaster, RenderPass, Scene, ShaderPass, SpotLight, UnrealBloomPass, Vector2, Vector3, WebGLRenderer, WebGLRenderTarget,
} from '../../vendor/three.min.js';
import * as props from './props.js';
import { choreograph, T } from './choreography.js';
import { createHeadset, stand } from './headset.js';
import { CARD, createInside } from './inside.js';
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
    roles: $$('#roles li').map(txt),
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
  const [portrait] = await Promise.all([
    loadImage($('.intro img').src),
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
  const room = props.room(win, WALL); room.position.z = WALL; scene.add(room);
  const outside = createOutside(win.r - win.l, win.t - win.b);
  outside.group.position.set((win.l + win.r) / 2, (win.b + win.t) / 2, WALL - 4.3); outside.group.children[0].scale.setScalar(1.35);
  scene.add(outside.group);

  const headset = createHeadset(content.roles), rest = new Vector3(0, 1.86, 1.05), base = stand();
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
  const roomFill = new PointLight(0xffb27a, 70, 44, 1.5); roomFill.position.set(5, 9, 13);
  const wallWash = new PointLight(0xffa766, 60, 22, 1.6); wallWash.position.set(-13, 7, -5);
  const key = new SpotLight(0xffd2a6, 150, 34, 0.5, 0.9, 1.4); key.position.set(-8, 12.5, 9); key.target.position.set(0, 5, -4);
  const rim = new SpotLight(0x7fa0ff, 170, 30, 0.6, 0.9, 1.4); rim.position.set(8, 11, -8.2); rim.target.position.set(0, 6.5, -4.4);
  const sky = new HemisphereLight(0x5a6fa8, 0x3a2010, 0.55);
  scene.add(glassGlow, roomFill, wallWash, key, key.target, rim, rim.target, sky, new AmbientLight(0xffc79a, 0.16));

  // ---- The world inside, and the person. Both arrive while the visitor looks at the desk. ----
  const inside = createInside(content, small);
  inside.scene.environment = reflect([[[1.3, 0.9, 0.7], [14, 5, 0.1], [0, 2, -7]], [[0.5, 0.5, 0.8], [14, 0.1, 14], [0, 8, 0]], [[0.4, 0.3, 0.3], [14, 0.1, 14], [0, -6, 0]]]); inside.scene.environmentIntensity = 0.7;
  pmrem.dispose();
  let act = null, person = null;
  const arriving = createPerson().then((p) => {
    person = p; p.group.visible = false; scene.add(p.group);
    const pose = choreograph(p, headset.group, rest); act = pose; pose.pose(0); p.group.position.x = -40;
    headset.group.position.copy(rest); headset.group.rotation.set(-0.06, 0, 0);
  }).catch((err) => console.warn('The person could not be loaded; going straight in.', err)).then(() => { headset.state.progress = 1; headset.state.ready = true; });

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
  let view = 'home', page = 0, cam = null, camK = null, running = false, world = false, entering = null;
  const homeFrame = () => (upright() ? frameOn(V(0, 2.3, 0.6), V(0.04, 0.16, 1), 3.3, 5.4) : frameOn(V(0, 2.55, 0.4), V(0.05, 0.13, 1), 9.4, 5.6));
  const target = () => {
    if (view === 'home') return homeFrame();
    const s = inside.spots[view][page], route = view === 'experience';
    if (upright()) return frameOn(s.at, s.normal, CARD.w * 1.07, CARD.h * 1.9, 0, -0.035);
    return frameOn(s.at, s.normal, CARD.w, CARD.h * 1.42, route ? (page % 2 ? -0.21 : 0.21) : 0, route ? 0.0 : -0.01);
  };
  function moveCamera(seconds = 1.7) {
    const token = (camK = {}), a = cam ?? target(), b = target(), far = a.pos.distanceTo(b.pos);
    const from = { look: a.look.clone(), pos: a.pos.clone(), d: a.d }, lift = Math.min(16, far * 0.1);
    return tween(seconds + Math.min(1.6, far * 0.012), (k) => {
      if (camK !== token) return;
      const e = ease(k), swell = Math.sin(Math.PI * e) * lift;
      cam = { look: from.look.clone().lerp(b.look, e), pos: from.pos.clone().lerp(b.pos, e), d: from.d + (b.d - from.d) * e };
      cam.pos.y += swell; cam.look.y += swell * 0.55; if (!world) cam.pos.z += swell;
    });
  }

  // ---- Going in and coming out ----
  const flood = $('#flood'), skipButton = $('[data-skip]');
  const setFlood = (v) => { flood.style.opacity = v; };
  const speed = () => (visits > 1 ? 1.45 : 1); let visits = 0;
  function sceneCamera(t) {
    // Pull back to meet the person, drift round while they lift the headset, then fly into the glass.
    const tall = upright(), h = homeFrame(), wide = tall ? 1.5 : 1;
    const a = { p: h.pos, l: h.look }, b = { p: V(2.6, 5.6, 15 * wide), l: V(-0.4, 4.75, -1.6) }, m = { p: V(1.2, 4.6, 12.5 * wide), l: V(0, 4.5, -1.6) }, c = { p: V(-3.2, 6.4, 9.6 * wide), l: V(0, 5.9, -3.2) };
    const g = headset.group, face = g.position, out = V(0, 0, 1).applyQuaternion(g.quaternion), d = { p: face.clone().addScaledVector(out, 6.2 * wide).add(V(-1.1, 0.1, 0)), l: face.clone() }, e = { p: face.clone().addScaledVector(out, 0.55), l: face.clone() };
    const keys = [[0, a], [1.75, b], [3.0, m], [4.2, c], [5.1, d]]; let p = a.p.clone(), l = a.l.clone();
    for (let i = 1; i < keys.length; i++) { const k = smooth(keys[i - 1][0], keys[i][0], t); p.lerp(keys[i][1].p, k); l.lerp(keys[i][1].l, k); }
    const z = smooth(4.95, T.end, t); p.lerp(e.p, z * z); l.lerp(e.l, z);
    cam = { pos: p, look: l, d: p.distanceTo(l) * 0.35 };
  }
  async function enter() {
    const token = (entering = {}); visits++; camK = null; skipButton.hidden = false; panel.hidden = true; sound.play('click'); document.body.classList.add('entering');
    if (!headset.state.ready) await Promise.race([arriving, new Promise((r) => setTimeout(r, 2500))]);
    if (entering !== token) return;
    if (act) {
      person.group.visible = true;
      await tween(T.end / speed(), (k) => {
        if (entering !== token) return;
        const t = k * T.end; act.pose(t); sceneCamera(t); headset.state.glow = smooth(4.3, 5.7, t); setFlood(smooth(5.55, T.end, t)); shadows = 2;
      });
    } else await flyIntoGlass(token);
    if (entering === token) arrive(true);
  }
  function flyIntoGlass(token) {
    const a = cam ?? homeFrame(), from = { p: a.pos.clone(), l: a.look.clone() }, to = rest.clone().add(V(0, 0, 0.6));
    return tween(1.6, (k) => { if (entering !== token) return; const e = ease(k); cam = { pos: from.p.clone().lerp(to, e), look: from.l.clone().lerp(rest, e), d: 2 }; headset.state.glow = k; setFlood(smooth(0.7, 1, k)); });
  }
  function arrive(gently) {
    entering = null; world = true; skipButton.hidden = true; document.body.classList.remove('entering'); document.body.classList.add('inside');
    if (person) person.group.visible = false; headset.state.glow = 0;
    inside.show(view, page, now); inside.jump();
    const t = target(); setFlood(gently ? 1 : 0); drawPanel();
    if (!gently) { cam = t; return; }
    sound.play('open');
    cam = { look: t.look.clone().add(V(0, 1.5, 0)), pos: t.pos.clone().addScaledVector(t.pos.clone().sub(t.look).normalize(), 15).add(V(0, 5, 0)), d: t.d };
    moveCamera(2.4); const token = (fade = {}); tween(1.3, (k) => { if (fade === token) setFlood(1 - ease(k)); });
  }
  let fade = null;
  async function leave() {
    const token = (fade = {}); entering = null; skipButton.hidden = true; document.body.classList.remove('entering');
    if (!world) { settle(); setFlood(0); moveCamera(1.1); return; }
    await tween(0.45, (k) => { if (fade === token) setFlood(k); });
    if (fade !== token || view !== 'home') return;
    world = false; document.body.classList.remove('inside'); settle();
    const t = homeFrame(); cam = { look: rest.clone(), pos: rest.clone().add(V(0, 0, 1.6)), d: t.d }; moveCamera(1.9);
    tween(0.9, (k) => { if (fade === token) setFlood(1 - ease(k)); });
  }
  function settle() { if (person) person.group.visible = false; headset.group.position.copy(rest); headset.group.rotation.set(-0.06, 0, 0); headset.state.glow = 0; shadows = 2; }

  // ---- Page controls ----
  const panel = $('#panel'), title = $('#panel-title'), links = $('#panel-links'), hint = $('#hint');
  const count = () => (view === 'home' ? 1 : inside.size(view));
  function drawPanel() {
    panel.hidden = view === 'home' || !!entering;
    $$('[data-step]', panel).forEach((b) => { b.hidden = count() < 2; });
    if (view !== 'home') { const c = inside.label(view, page); title.textContent = count() > 1 ? `${view === 'experience' ? c.group : c.title}, ${c.count}` : c.group; title.setAttribute('aria-label', [c.time, c.title, c.count].filter(Boolean).join(', ')); }
    const list = view === 'projects' ? [content.projects[page].link] : view === 'contact' ? content.contacts.map((c) => c.link).filter(Boolean) : [];
    links.replaceChildren(...list.map((a, i) => {
      const b = document.createElement('a'); b.href = a.href; b.rel = 'noopener'; b.textContent = view === 'contact' ? content.contacts[i].label : txt(a); return b;
    }));
    $$('.bar nav a').forEach((a) => (a.hash === `#${view}` ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  }
  function show(next, at = 0) {
    if (!inside.spots[next]) next = 'home';
    const changed = next !== view; if (!changed && at === page && next !== 'home') { drawPanel(); return; }
    view = next; page = at; hint.style.opacity = 0;
    if (view === 'home') { if (changed) leave(); drawPanel(); return; }
    fade = null;
    if (world) { setFlood(0); inside.show(view, page, now); if (changed) inside.jump(); drawPanel(); moveCamera(changed ? 2.2 : 1.5); return; }
    drawPanel();
    if (entering) return;                       // already on the way in: they will arrive at the new choice
    if (calm.matches || !started) { arrive(started); return; }
    enter();
  }
  function step(by) { const n = count(); if (n < 2 || entering) return; show(view, (page + by + n) % n); sound.play('click'); }
  const go = (name) => { if (location.hash !== `#${name}`) location.hash = name; else route(); };
  const route = () => { if (running) show(location.hash.slice(1) || 'home'); };
  const skipIn = () => { if (entering) arrive(true); };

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
    roomFill.intensity = 6 + 64 * v; wallWash.intensity = 60 * v; key.intensity = 14 + 136 * v; scene.environmentIntensity = 0.13 + 0.29 * v;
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
  const boards = inside.cards.map((c) => ({ object: c.mesh, label: c.item.title, action: () => { if (c.section === view && c.i === page) step(1); else if (c.section === view) show(view, c.i); else go(c.section); } }));
  const ray = new Raycaster(), pointer = new Vector2(9, 9), drift = new Vector2();
  let hovered = null, down = null, moved = true;
  function pick() {
    if (entering) return null;
    ray.setFromCamera(pointer, camera); const list = world ? boards : things;
    const hit = ray.intersectObjects(list.map((t) => t.object), true)[0]; if (!hit || (world && hit.distance > 60)) return null;
    return list.find((t) => { let o = hit.object; while (o && o !== t.object) o = o.parent; return o; });
  }
  const el = renderer.domElement;
  const place = (e) => { pointer.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2); moved = true; hint.style.transform = `translate(${Math.min(e.clientX + 16, innerWidth - 190)}px, ${e.clientY + 18}px)`; };
  el.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') place(e); });
  el.addEventListener('pointerleave', () => { pointer.set(9, 9); moved = true; });
  el.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY }; });
  el.addEventListener('pointerup', (e) => {
    if (!down) return;
    const dx = e.clientX - down.x, dy = e.clientY - down.y; down = null;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) { step(dx < 0 ? 1 : -1); return; }
    if (Math.hypot(dx, dy) > 12) return;
    if (entering) { skipIn(); return; } place(e); pick()?.action();
    if (e.pointerType !== 'mouse') pointer.set(9, 9);
  });
  let wheelAt = 0;
  el.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (view === 'home' || performance.now() - wheelAt < 650 || Math.abs(e.deltaY) < 8) return;
    wheelAt = performance.now(); step(e.deltaY > 0 ? 1 : -1);
  }, { passive: false });
  addEventListener('keydown', (e) => {
    if (!running || e.ctrlKey || e.metaKey || e.altKey) return;
    if (entering && (e.key === 'Escape' || e.key === 'Enter' && document.activeElement === document.body)) { e.preventDefault(); skipIn(); } else if (e.key === 'Escape') go('home'); else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') step(1); else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') step(-1);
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
    camK = null; if (!entering) cam = target(); drawPanel();
  }
  addEventListener('resize', () => { if (running) resize(); });

  let now = 0, lastFrame = 0, slow = 0, frames60 = 0;
  const right = new Vector3(), up = new Vector3();
  function advance(dt) {
    now += dt;
    for (const t of [...tweens]) {
      t.t += dt; if (t.t < 0) continue;
      const k = Math.min(1, t.t / t.seconds); t.step(k);
      if (k === 1) { tweens.delete(t); t.done(); }
    }
  }
  function frame() {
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
    if (world) { inside.eye = camera.position; inside.update(now, dt); }
    else { outside.update(now, dt); headset.update(now); glassGlow.intensity = 3 + headset.state.glow * 26; mug.userData.steam.material.uniforms.time.value = now; mug.userData.steam.lookAt(camera.position.x, mug.userData.steam.getWorldPosition(right).y, camera.position.z); }
    const stageScene = world ? inside.scene : scene;

    renderer.shadowMap.autoUpdate = false; if (shadows > 0) { renderer.shadowMap.needsUpdate = true; shadows--; }
    if (composer) { finish.uniforms.time.value = now; pass.scene = stageScene; bloom.strength = world ? 0.1 : 0.26; composer.render(); } else renderer.render(stageScene, camera);
  }
  function resizeKeepingCamera() { renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight, false); composer?.setPixelRatio(ratio); slow = 0; }
  document.addEventListener('visibilitychange', () => { if (running) renderer.setAnimationLoop(document.hidden ? null : frame); });

  return {
    start() {
      running = true; resize(); lastFrame = performance.now();
      const first = location.hash.slice(1);
      if (inside.spots[first] && view !== first) { started = false; route(); }     // a link straight to a section skips the opening
      else if (view === 'home') { const t = target(); cam = { look: t.look, pos: t.pos.clone().add(V(0, 1.4, 6)), d: t.d }; moveCamera(2.4); }
      started = true; renderer.setAnimationLoop(frame);
    },
    stop() { running = false; renderer.setAnimationLoop(null); sound.toggle(false); soundButton.setAttribute('aria-pressed', 'false'); soundButton.textContent = 'Sound off'; hint.style.opacity = 0; },
    // For checks: jump ahead so screenshots show finished moves.
    async skip(seconds) { for (let s = 0; s < seconds; s += 0.05) { advance(0.05); await null; await null; await null; } },
    freeze(on) { renderer.setAnimationLoop(on ? null : frame); }, draw() { lastFrame = performance.now(); moved = true; frame(); },
    stats: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, ratio, slow, view, page, world, entering: !!entering, person: !!person, ready: headset.state.ready, moving: tweens.size }),
  };
}
