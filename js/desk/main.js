// The desk: puts the props together, moves the camera between them and connects the page controls.
import {
  ACESFilmicToneMapping, AmbientLight, BoxGeometry, Color, EffectComposer, Group, HalfFloatType, HemisphereLight, Mesh, MeshBasicMaterial,
  Object3D, OutputPass, PCFShadowMap, PerspectiveCamera, PMREMGenerator, PointLight, Quaternion, Raycaster, RenderPass, Scene, ShaderPass,
  UnrealBloomPass, Vector2, Vector3, WebGLRenderer, WebGLRenderTarget,
} from '../../vendor/three.min.js';
import * as props from './props.js';
import { createOutside } from './outside.js';
import { createScreen } from './screen.js';
import { sound } from './sound.js';

const FOV = 32, TAN = Math.tan((FOV / 2) * (Math.PI / 180));
const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const txt = (el) => el?.textContent.trim().replace(/\s+/g, ' ') ?? '';
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

// All wording comes from index.html.
function readContent() {
  return {
    roles: $$('#roles li').map(txt),
    about: $$('[data-screen]').map((d) => ({ title: d.dataset.screen, paragraphs: $$('p', d).map(txt) })),
    sheets: $$('[data-sheet]').map((d) => ({ title: d.dataset.sheet, entries: $$('li', d).map((li) => ({ time: txt($('time', li)), title: txt($('h3', li)), text: txt($('p', li)) })) })),
    projects: $$('#projects article').map((a) => ({ label: a.dataset.disk, colour: a.dataset.colour, art: a.dataset.art, title: txt($('h3', a)), body: txt($('p', a)), stack: txt($('.stack', a)), link: $('a', a) })),
    services: $$('#services article').map((a) => ({ title: txt($('h3', a)), text: txt($('p', a)) })),
    contacts: $$('.contacts li').map((li) => ({ label: txt($('span', li)), value: txt($('a,b', li)), link: $('a', li) })),
  };
}

const loadImage = (src) => new Promise((done) => { const i = new Image(); i.onload = () => done(i); i.onerror = () => done(null); i.src = src; });

export async function createDesk(stage) {
  const content = readContent();
  const [portrait] = await Promise.all([
    loadImage($('.intro img').src),
    ...['700 20px Barlow', '400 20px Plex', '600 20px Plex', '400 20px Kalam', '700 20px Kalam'].map((f) => document.fonts.load(f).catch(() => {})),
  ]);

  const small = Math.min(innerWidth, innerHeight) < 600 || matchMedia('(pointer: coarse)').matches;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const renderer = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = ACESFilmicToneMapping; renderer.toneMappingExposure = 1.3;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap;
  stage.replaceChildren(renderer.domElement);

  const scene = new Scene(), camera = new PerspectiveCamera(FOV, 1, 0.1, 80);
  scene.background = new Color(0x080504);

  // A tiny box of lights, used only for reflections.
  const env = new Scene();
  for (const [c, s, p] of [[[5, 2.6, 1.1], [3, 2, 0.1], [-4, 4, 2]], [[0.35, 0.5, 0.95], [6, 4, 0.1], [0, 3, -6]], [[0.7, 0.42, 0.25], [12, 0.1, 12], [0, 7, 0]]]) {
    const m = new Mesh(new BoxGeometry(...s), new MeshBasicMaterial({ color: new Color(...c) })); m.position.set(...p); env.add(m);
  }
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(env, 0.05).texture; scene.environmentIntensity = 0.42; pmrem.dispose();

  // ---- Scene ----
  const win = { l: -7.9, r: 1.5, b: 1.5, t: 8.2 };
  scene.add(props.room(win));
  const outside = createOutside(win.r - win.l, win.t - win.b);
  outside.group.position.set((win.l + win.r) / 2, (win.b + win.t) / 2, -4.3);
  scene.add(outside.group);

  const SW = 3.3, SH = 2.475, screen = createScreen(SW, SH, content.roles);
  const computer = props.computer(screen.mesh, SW, SH); computer.position.set(-0.6, 0, -1.4);
  const lamp = props.lamp(); lamp.position.set(-5.7, 0, -1.3);
  const plant = props.plant(); plant.position.set(-8.7, 0, -2.0);
  const mug = props.mug(); mug.position.set(2.5, 0, 2.1); mug.rotation.y = -0.5;
  const books = props.books(); books.position.set(9.0, 0, -2.5); books.rotation.y = -0.18;
  const photo = props.photo(portrait); photo.scale.setScalar(0.86); photo.position.set(9.0, books.userData.top + 0.01, -2.7); photo.rotation.set(-0.14, -0.2, 0);
  const bus = props.toyBus(); bus.position.set(4.6, 0, 2.5); bus.rotation.y = 0.35;
  const board = props.board(content.services); board.position.set(5.9, 5.4, -3.98);

  const tray = props.diskTray(5.7); tray.position.set(5.1, 0, -0.5); tray.rotation.y = -0.1;
  const disks = content.projects.map((p, i) => {
    const d = props.disk({ ...p, number: i + 1 }), n = content.projects.length;
    tray.add(d); d.position.set((i - (n - 1) / 2) * (5.4 / n), 0.86, -0.05); d.rotation.set(-0.24, 0, [0.02, -0.03, 0.025, -0.02][i % 4]);
    return d;
  });
  scene.add(computer, lamp, plant, mug, books, photo, bus, board, tray);
  tray.updateMatrixWorld(true); disks.forEach((d) => scene.attach(d));

  const paper = props.clipboard(content.sheets); paper.position.set(-4.5, 0.12, 2.15); paper.rotation.copy(props.flat(0.2));
  const paperShadow = props.groundShadow(4.2, 5.2); paperShadow.position.set(-4.5, 0.012, 2.15);
  const phone = props.phone(content.contacts.slice(0, 4).map((c) => [c.label, c.value])); phone.position.set(7.6, 0.22, 2.1); phone.rotation.copy(props.flat(-0.25)); phone.scale.setScalar(0.92);
  const phoneShadow = props.groundShadow(2.4, 4.1); phoneShadow.position.set(7.6, 0.013, 2.1);
  scene.add(paper, paperShadow, phone, phoneShadow);

  const screenGlow = new PointLight(0xff9a3c, 7, 9, 1.8); screenGlow.position.set(-0.6, 2.7, 1.6);
  const roomFill = new PointLight(0xffb27a, 60, 40, 1.5); roomFill.position.set(5, 9, 11);
  scene.add(screenGlow, roomFill, new HemisphereLight(0x5a6fa8, 0x3a2010, 0.55), new AmbientLight(0xffc79a, 0.16));

  // ---- Movement ----
  const tweens = new Set();
  function tween(seconds, step, delay = 0) {
    if (calm.matches) { step(1); shadows = 2; return Promise.resolve(); }
    return new Promise((done) => tweens.add({ t: -delay, seconds, step, done }));
  }
  let shadows = 2;
  const facing = new Object3D();
  function face(position, normal) { facing.position.copy(position); facing.lookAt(position.clone().add(normal)); return facing.quaternion.clone(); }
  // Moves an object, replacing any move it is already making.
  function fly(obj, position, quaternion, seconds = 1, arc = 0, delay = 0) {
    const token = (obj.userData.move = {});
    let from;
    return tween(seconds, (k) => {
      if (obj.userData.move !== token) return;
      from ??= { p: obj.position.clone(), q: obj.quaternion.clone() };
      const e = ease(k);
      obj.position.lerpVectors(from.p, position, e); obj.position.y += Math.sin(Math.PI * e) * arc;
      obj.quaternion.slerpQuaternions(from.q, quaternion, e);
      shadows = 2;
    }, delay);
  }
  const rest = new Map([paper, phone, ...disks].map((o) => [o, { p: o.position.clone(), q: o.quaternion.clone() }]));
  const putBack = (o, s = 0.9) => fly(o, rest.get(o).p, rest.get(o).q, s, 0.25);

  // ---- Views ----
  const V = (x, y, z) => new Vector3(x, y, z);
  const upright = () => camera.aspect < 0.9;
  const paperHeld = { p: V(-3.9, 3.3, 3.2), n: V(0.1, 0.1, 1) }, phoneHeld = { p: V(5.4, 3.0, 3.6), n: V(-0.08, 0.1, 1) };
  const screenAt = V(-0.6, computer.userData.screenY, computer.userData.screenZ - 1.4);
  const frames = {
    home: () => (upright() ? { c: V(-0.6, 3.1, 0), n: V(0.06, 0.2, 1), w: 7.4, h: 7 } : { c: V(0.35, 3.0, 0), n: V(0.03, 0.17, 1), w: 18.4, h: 8.2 }),
    about: () => ({ c: screenAt, n: V(0, 0.03, 1), w: SW * 1.12, h: SH * (upright() ? 1.5 : 1.42), dy: -0.04 }),
    projects: () => (item !== null ? { c: screenAt, n: V(0.05, 0.05, 1), w: SW * 1.12, h: SH * 1.62, dy: -0.12 } : { c: V(4.9, 1.15, 0), n: V(0.06, 0.28, 1), w: 6.3, h: 4.2 }),
    experience: () => ({ c: paperHeld.p, n: paperHeld.n, w: 3.0, h: upright() ? 5.2 : 4.5, dy: 0.045 }),
    services: () => (upright() ? { c: board.userData.spots[page].clone().add(board.position), n: V(0, 0, 1), w: 1.9, h: 3 } : { c: board.position, n: V(0, -0.02, 1), w: 6.2, h: 5.1, dy: 0.03 }),
    contact: () => ({ c: phoneHeld.p.clone().add(V(upright() ? 0 : -0.45, 0.3, 0)), n: phoneHeld.n, w: 1.75, h: upright() ? 4.4 : 3.9 }),
  };
  let view = 'home', page = 0, item = null, cam = null, from = null, camK = 1, running = false;
  const target = () => {
    const f = frames[view](), n = f.n.clone().normalize();
    const d = Math.max(f.h / 2 / TAN, f.w / 2 / (TAN * camera.aspect));
    const look = f.c.clone(); look.y += (f.dy ?? 0) * f.h;
    return { look, pos: look.clone().addScaledVector(n, d), d };
  };
  let camToken;
  function moveCamera(seconds = 1.7) {
    const token = (camToken = {}), a = cam ?? target(), b = target();
    from = { look: a.look.clone(), pos: a.pos.clone(), d: a.d };
    const lift = Math.min(2.4, from.pos.distanceTo(b.pos) * 0.12);
    return tween(seconds, (k) => {
      if (camToken !== token) return;
      const e = ease(k), swell = Math.sin(Math.PI * e) * lift;
      cam = { look: from.look.clone().lerp(b.look, e), pos: from.pos.clone().lerp(b.pos, e), d: from.d + (b.d - from.d) * e };
      cam.pos.z += swell; cam.pos.y += swell * 0.25;
    });
  }

  // ---- Page controls ----
  const panel = $('#panel'), title = $('#panel-title'), links = $('#panel-links'), hint = $('#hint');
  const count = () => ({ about: content.about.length, experience: content.sheets.length, projects: content.projects.length, services: upright() ? board.userData.spots.length : 1 }[view] ?? 1);
  function drawPanel() {
    panel.hidden = view === 'home';
    const many = count() > 1;
    $$('[data-step]', panel).forEach((b) => { b.hidden = !many; });
    const at = `${page + 1} of ${count()}`;
    title.textContent = {
      home: '', about: `${content.about[page]?.title}, ${at}`, experience: `${content.sheets[page]?.title}, ${at}`,
      projects: item === null ? 'Pick a disk' : `${content.projects[page].title}, ${at}`,
      services: upright() ? `${content.services[page]?.title}, ${at}` : 'Services', contact: 'Contact',
    }[view];
    const list = view === 'projects' && item !== null ? [content.projects[page].link] : view === 'contact' ? content.contacts.map((c) => c.link).filter(Boolean) : [];
    links.replaceChildren(...list.map((a, i) => {
      const b = document.createElement('a'); b.href = a.href; b.rel = 'noopener';
      b.textContent = view === 'contact' ? content.contacts[i].label : txt(a);
      return b;
    }));
    $$('.bar nav a').forEach((a) => (a.hash === `#${view}` ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  }

  function turnPages() {
    paper.userData.pages.forEach((p, i) => {
      const goal = i < page ? -2.75 : 0; let start;
      const token = (p.userData.move = {});
      if (i > page || goal === 0) p.visible = true;
      tween(0.7, (k) => { if (p.userData.move !== token) return; start ??= p.rotation.x; p.rotation.x = start + (goal - start) * ease(k); p.visible = k < 1 || goal === 0; });
    });
  }

  async function insertDisk(i) {
    const previous = item, d = disks[i];
    item = page = i;
    if (previous !== null && previous !== i) putBack(disks[previous], 1.1);
    const s = computer.userData.slot.clone().add(computer.position), flatDisk = new Quaternion().setFromEuler(props.flat(0));
    drawPanel(); moveCamera(1.9);
    screen.show({ kind: 'reading', disk: content.projects[i].label }, now + (calm.matches ? 0 : 1.5));
    await fly(d, s.clone().add(V(0, 0.05, 2.1)), flatDisk, 1.1, 1.3);
    if (item !== i) return;
    sound.play('drive');
    await fly(d, s.clone().add(V(0, 0, -0.72)), flatDisk, 0.6);
    await tween(0.9, () => {});
    if (item !== i || view !== 'projects') return;
    screen.show({ ...content.projects[i], kind: 'project', count: `${i + 1}/${content.projects.length}` }, now);
  }
  function ejectDisk() { if (item !== null) putBack(disks[item], 1.1); item = null; }

  function show(next, opts = {}) {
    if (!frames[next]) next = 'home';
    const changed = next !== view;
    if (changed || opts.page === undefined) page = 0;
    if (opts.page !== undefined) page = opts.page;
    if (next !== 'projects') ejectDisk();
    if (view === 'experience' && next !== 'experience') putBack(paper);
    if (view === 'contact' && next !== 'contact') putBack(phone);
    view = next;
    if (changed) sound.play('click');
    if (view === 'projects' && opts.disk !== undefined) { insertDisk(opts.disk); return; }
    if (view === 'about') { const a = content.about[page]; screen.show({ ...a, kind: 'page', count: `${page + 1}/${content.about.length}` }, now + (changed && !calm.matches ? 0.9 : 0)); }
    else if (item === null) screen.show({ kind: 'home' }, now);
    if (view === 'experience') { if (changed) fly(paper, paperHeld.p, face(paperHeld.p, paperHeld.n), 1.4, 0.3); turnPages(); }
    if (view === 'contact' && changed) fly(phone, phoneHeld.p, face(phoneHeld.p, phoneHeld.n), 1.4, 0.3);
    drawPanel();
    if (changed || view === 'services' || view === 'projects') moveCamera();
  }
  function step(by) {
    const n = count(), next = (page + by + n) % n;
    if (n < 2) return;
    if (view === 'projects') show('projects', { disk: item === null ? (by > 0 ? 0 : n - 1) : next });
    else show(view, { page: next });
    sound.play('click');
  }
  const go = (name) => { if (location.hash !== `#${name}`) location.hash = name; else route(); };
  const route = () => { if (running) show(location.hash.slice(1) || 'home'); };
  function back() { if (view === 'projects' && item !== null) show('projects'); else go('home'); }

  // ---- Lights ----
  let power = 1;
  const lightsButton = $('[data-lights]');
  function toggleLights() {
    const on = power < 0.5, a = power, b = on ? 1 : 0;
    lightsButton.setAttribute('aria-pressed', String(!on)); sound.play('click');
    tween(on ? 0.9 : 0.35, (k) => {
      const flick = on && k < 0.8 ? (Math.sin(k * 60) > 0.2 ? 0.75 : 0.15) : 1;
      setPower((a + (b - a) * k) * (k === 1 ? 1 : flick));
    });
  }
  function setPower(v) {
    power = v; lamp.userData.setPower(v); outside.setPower(v);
    roomFill.intensity = 7 + 53 * v; scene.environmentIntensity = 0.13 + 0.29 * v;
  }
  setPower(1);

  function driveBus() {
    if (bus.userData.driving) return;
    bus.userData.driving = true;
    const start = bus.position.clone(), angle = bus.rotation.y;
    tween(3.4, (k) => {
      // A small loop around the open part of the desk, back to where it was parked.
      const a = ease(k) * Math.PI * 2;
      bus.position.set(start.x + Math.sin(a) * 0.95, 0, start.z + (1 - Math.cos(a)) * 0.32);
      bus.rotation.y = k === 1 ? angle : angle - Math.sin(a) * 0.5; shadows = 2;
    }).then(() => { bus.userData.driving = false; });
  }

  // ---- Pointer ----
  const things = [
    [computer, 'About me', () => (view === 'about' ? step(1) : go('about'))], [paper, 'Experience', () => (view === 'experience' ? step(1) : go('experience'))],
    [board, 'Services', () => go('services')], [phone, 'Contact', () => go('contact')], [photo, 'About me', () => go('about')],
    [lamp, 'Lamp', toggleLights], [bus, 'Start the bus', driveBus],
    ...disks.map((d, i) => [d, content.projects[i].title, () => { if (location.hash !== '#projects') history.pushState(null, '', '#projects'); show('projects', { disk: i }); }]),
  ].map(([object, label, action]) => ({ object, label, action, lift: 0, movable: object === bus || disks.includes(object) }));
  const ray = new Raycaster(), pointer = new Vector2(9, 9), drift = new Vector2();
  let hovered = null, down = null, moved = true;
  function pick() {
    ray.setFromCamera(pointer, camera);
    const hit = ray.intersectObjects(things.map((t) => t.object), true)[0];
    return hit ? things.find((t) => { let o = hit.object; while (o && o !== t.object) o = o.parent; return o; }) : null;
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
    place(e); pick()?.action();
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
    if (e.key === 'Escape') back(); else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') step(1); else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') step(-1);
  });
  addEventListener('hashchange', route);
  // In the desk, a click on the current section link goes back to its first page.
  $$('.bar a').forEach((a) => a.addEventListener('click', (e) => { if (running) { e.preventDefault(); go(a.hash.slice(1)); } }));
  $$('[data-step]').forEach((b) => b.addEventListener('click', () => step(Number(b.dataset.step))));
  $('[data-back]').addEventListener('click', back);
  lightsButton.addEventListener('click', toggleLights);
  const soundButton = $('[data-sound]');
  soundButton.addEventListener('click', () => { sound.toggle(); soundButton.setAttribute('aria-pressed', String(sound.on)); soundButton.textContent = sound.on ? 'Sound on' : 'Sound off'; });

  // ---- Drawing ----
  let composer = null, bloom, finish, ratio = Math.min(devicePixelRatio, small ? 1.5 : 1.75);
  if (!small) {
    composer = new EffectComposer(renderer, new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 4 }));
    composer.addPass(new RenderPass(scene, camera));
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
    page = Math.min(page, count() - 1); camToken = null; cam = target(); drawPanel();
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
    for (const t of things) {
      if (!t.movable) continue;
      const goal = t === hovered && !(t.object === disks[item]) ? 0.16 : 0, d = (goal - t.lift) * Math.min(1, dt * 12);
      if (Math.abs(d) > 0.0004) { t.lift += d; if (!tweens.size) shadows = 1; t.object.children.forEach((c) => { c.position.y += d; }); }
    }
    outside.update(now, dt); screen.update(now);
    mug.userData.steam.material.uniforms.time.value = now; mug.userData.steam.lookAt(camera.position.x, mug.userData.steam.getWorldPosition(right).y, camera.position.z);
    computer.userData.led.material.color.set(item !== null && now % 0.24 < 0.12 ? 0xffb347 : 0x55e07a);

    renderer.shadowMap.autoUpdate = false; if (shadows > 0) { renderer.shadowMap.needsUpdate = true; shadows--; }
    if (composer) { finish.uniforms.time.value = now; composer.render(); } else renderer.render(scene, camera);
  }
  function resizeKeepingCamera() { renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight, false); composer?.setPixelRatio(ratio); slow = 0; }
  document.addEventListener('visibilitychange', () => { if (running) renderer.setAnimationLoop(document.hidden ? null : frame); });

  return {
    start() {
      running = true; resize(); lastFrame = performance.now();
      // Arrive from slightly further away.
      const t = target(); cam = { look: t.look, pos: t.pos.clone().add(V(0, 1.2, 5)), d: t.d }; moveCamera(2.4);
      route(); renderer.setAnimationLoop(frame);
    },
    stop() { running = false; renderer.setAnimationLoop(null); sound.toggle(false); soundButton.setAttribute('aria-pressed', 'false'); soundButton.textContent = 'Sound off'; hint.style.opacity = 0; },
    // For checks: jump ahead so screenshots show finished moves.
    async skip(seconds) { for (let s = 0; s < seconds; s += 0.05) { advance(0.05); await null; await null; await null; } },
    stats: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, ratio, slow, view, page, item, moving: tweens.size }),
  };
}
