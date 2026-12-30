// The world inside the headset: sunrise on the coast road outside Freetown. Experience is a bus route; the other sections are viewpoints along the coast.
import { CircleGeometry, CylinderGeometry, DirectionalLight, FogExp2, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Scene, Vector3 } from '../../vendor/three.min.js';
import { loadLight, loadSky, makeSea, SUN } from './air.js';
import { art } from './art.js';
import { copies, createLand, LOOKOUTS, roadX, shoreGlsl, UNIT } from './land.js';
import { loadModel } from './models.js';
import { canvas, texture, wrap } from './textures.js';
import { createVehicles, heading } from './vehicles.js';

const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), clamp = (t, a = 0, b = 1) => Math.min(b, Math.max(a, t));
const smooth = (a, b, t) => { const k = clamp((t - a) / (b - a)); return k * k * (3 - 2 * k); };
const GAP = 24, HIGH = 2.95, OUT = 5.95;                  // distance between stops, height of a card's middle, distance from the middle of the road
export const CARD = { w: 4.6, h: 4.4 }, SECTIONS = ['experience', 'projects', 'services', 'about', 'contact'];
const INK = '#0f1b40', CREAM = '#fff2dc', AMBER = '#ffbe6b', SOFT = '#c4cdea';

// ---- Cards ----
const CW = 1056, CH = 1010, M = 76;
function drawCard(g, item, t) {
  g.clearRect(0, 0, CW, CH);
  g.save(); g.beginPath(); g.rect(0, 0, CW, CH); g.clip();
  const bg = g.createLinearGradient(0, 0, 0, CH); bg.addColorStop(0, '#1a2a5e'); bg.addColorStop(1, INK); g.fillStyle = bg; g.fillRect(0, 0, CW, CH);
  // A border of gara resist dots.
  g.fillStyle = '#8fa8e0'; for (let x = 24; x < CW; x += 44) for (const [y, s] of [[CH - 26, 5], [CH - 44, 3]]) { g.globalAlpha = 0.5; g.beginPath(); g.ellipse(x + (s === 3 ? 22 : 0), y, s * 1.5, s, 0.5, 0, 7); g.fill(); }
  g.globalAlpha = 1; g.restore();
  g.textBaseline = 'alphabetic'; g.textAlign = 'left';
  let y = 126;
  g.fillStyle = SOFT; g.font = '500 44px Barlow'; g.fillText(item.group, M, y); g.textAlign = 'right'; g.fillText(item.count, CW - M, y); g.textAlign = 'left';
  if (item.art) { g.save(); g.translate(M, 176); g.strokeStyle = AMBER; g.lineWidth = 4; art[item.art]?.(g, CW - M * 2, 210, t, AMBER, INK, SOFT); g.restore(); y = 400; }
  if (item.time) { y += 92; g.fillStyle = AMBER; g.font = '700 64px Barlow'; g.fillText(item.time, M, y); }
  g.fillStyle = CREAM; g.font = `700 ${item.title.length > 26 ? 82 : 96}px Barlow`; y += 98;
  for (const l of wrap(g, item.title, CW - M * 2)) { g.fillText(l, M, y); y += 88; }
  y += item.rows ? 14 : -4;
  if (item.rows) for (const [a, b] of item.rows) { g.fillStyle = SOFT; g.font = '500 44px Barlow'; g.fillText(a, M, y + 16); g.fillStyle = CREAM; g.font = '700 58px Barlow'; g.fillText(b, M, y + 74, CW - M * 2); y += 132; }
  // The largest text size that fits the space left.
  const room = CH - 84 - (item.stack ? 74 : 0) - y;
  for (const size of [78, 70, 64, 58, 52, 47, 43]) {
    const step = Math.round(size * 1.26); g.font = `500 ${size}px Barlow`;
    const paras = (item.text ?? []).map((p) => wrap(g, p, CW - M * 2)), tall = paras.reduce((n, l) => n + l.length * step + 20, 0) - 20;
    if (tall > room && size > 43) continue;
    g.fillStyle = '#e6ebfb'; y += size - 50; for (const lines of paras) { for (const l of lines) { g.fillText(l, M, y); y += step; } y += 20; }
    break;
  }
  if (item.stack) { g.fillStyle = AMBER; g.font = '500 44px Barlow'; g.fillText(item.stack, M, Math.min(y + 14, CH - 74), CW - M * 2); }
}

// Printed surfaces keep their exact colours: this undoes the darkening that the final picture gives to deep colours.
function printed(map) {
  const m = new MeshBasicMaterial({ map });
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'float low_ = min(outgoingLight.r, min(outgoingLight.g, outgoingLight.b)); outgoingLight += (low_ < .04 ? .4 * sqrt(low_) : low_ + .04) - low_;\n#include <opaque_fragment>'); };
  m.customProgramCacheKey = () => 'printed'; return m;
}

// What each section holds, one entry per card.
export function listsOf(content) {
  return {
    experience: content.sheets.flatMap((s) => s.entries.map((e) => ({ group: s.title, time: e.time, title: e.title, text: [e.text] }))),
    about: content.about.map((p) => ({ group: 'About', title: p.title, text: p.paragraphs })),
    projects: content.projects.map((p) => ({ group: 'Projects', title: p.title, text: [p.body], stack: p.stack, art: p.art })),
    services: content.services.map((s) => ({ group: 'Services', title: s.title, text: [s.text] })),
    contact: [{ group: 'Contact', title: "Let's talk", rows: content.contacts.map((c) => [c.label, c.value]) }],
  };
}

export async function createInside(lists, { name, small, pmrem }) {
  const time = { value: 0 }, scene = new Scene(), stops = lists.experience, side = (i) => (i % 2 ? 1 : -1);
  const [sky, light, minibus, car, kekeh, scenery] = await Promise.all([loadSky(), loadLight(pmrem), ...['minibus', 'car', 'kekeh', 'scenery'].map((n) => loadModel(`world/${n}.bin`))]);
  scene.fog = new FogExp2(0xd9a08a, 0.0029); scene.environment = light; scene.environmentIntensity = 1.15;
  const models = { minibus, car, kekeh, scenery };
  const [sea, land] = await Promise.all([makeSea(sky.photo, time, shoreGlsl), createLand(models, { stops: stops.length, gap: GAP, side, time, small })]);
  const vehicles = createVehicles(models, { name, small });
  scene.add(sky.dome, sea, land.group, vehicles.group);

  // The sun. Its shadows cover the area round the visitor and move with them.
  const sun = new DirectionalLight(0xffb47c, 5.0), way = V(SUN.x * 1.6, 0.27, SUN.z).normalize(), REACH = 27; sun.castShadow = true; sun.shadow.mapSize.setScalar(small ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -REACH, right: REACH, top: REACH * 0.62, bottom: -REACH * 0.62, near: 1, far: 130 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.035; sun.shadow.radius = 2.2; scene.add(sun, sun.target);
  const across = V().crossVectors(V(0, 1, 0), way).normalize(), upward = V().crossVectors(way, across), grid = (REACH * 2) / (small ? 1024 : 2048), focus = V();
  function shine(at) { // moves in whole shadow pixels, so edges do not shimmer
    const a = Math.round(at.dot(across) / grid) * grid, b = Math.round(at.dot(upward) / grid) * grid, c = at.dot(way);
    sun.target.position.set(0, 0, 0).addScaledVector(across, a).addScaledVector(upward, b).addScaledVector(way, c); sun.position.copy(sun.target.position).addScaledVector(way, 70); sun.target.updateMatrixWorld(); sun.updateMatrixWorld();
  }

  // ---- The cards, on steel boards beside the road ----
  const spots = {}, cards = [], boards = [], plate = new PlaneGeometry(CARD.w, CARD.h), restMap = texture(canvas(64, 62, (g) => { g.fillStyle = INK; g.fillRect(0, 0, 64, 62); }));
  function card(section, i, at, normal) {
    const list = lists[section], m = new Mesh(plate, printed(restMap)), n = normal.clone().normalize();
    m.position.copy(at).addScaledVector(n, 0.055); m.lookAt(m.position.clone().add(n)); scene.add(m); boards.push({ x: at.x, y: at.y - HIGH, z: at.z, turn: Math.atan2(n.x, n.z) });
    const c = { section, i, mesh: m, item: { ...list[i], count: list.length > 1 ? `${i + 1} of ${list.length}` : '' }, used: 0 }; cards.push(c); (spots[section] ??= [])[i] = { at, normal: n, card: c };
  }
  const poleLook = new MeshStandardMaterial({ color: 0x8b8e92, roughness: 0.4, metalness: 0.8 }), years = new Group(); scene.add(years);
  stops.forEach((s, i) => {
    const z = -i * GAP, a = heading(z), k = side(i), right = V(Math.cos(a), 0, -Math.sin(a)), back = V(Math.sin(a), 0, Math.cos(a)), mid = V(roadX(z), 0, z);
    card('experience', i, mid.clone().addScaledVector(right, k * OUT).setY(HIGH), back.clone().addScaledVector(right, -k * 0.26));
    const year = s.time.match(/\d{4}/)?.[0]; if (!year) return;
    // A bus stop sign with the year.
    const at = mid.clone().addScaledVector(right, k * 2.9).addScaledVector(back, 0.35), post = new Mesh(new CylinderGeometry(0.036, 0.036, 3.1, 12), poleLook); post.position.copy(at).setY(1.5); post.castShadow = true;
    const face = new Mesh(new CircleGeometry(0.44, 48), printed(texture(canvas(256, 256, (g) => { g.fillStyle = AMBER; g.fillRect(0, 0, 256, 256); g.strokeStyle = INK; g.lineWidth = 13; g.beginPath(); g.arc(128, 128, 113, 0, 7); g.stroke(); g.fillStyle = INK; g.textAlign = 'center'; g.font = '700 102px Barlow'; g.fillText(year, 128, 163); }))));
    const rim = new Mesh(new CylinderGeometry(0.47, 0.47, 0.05, 48), poleLook); rim.rotation.set(Math.PI / 2, 0, 0); rim.castShadow = true; face.position.z = 0.03;
    const sign = new Group(); sign.add(rim, face); sign.position.copy(at).setY(3.28).addScaledVector(back, 0.06); sign.rotation.y = a; years.add(post, sign);
  });
  for (const [section, [cx, cz, h]] of Object.entries(LOOKOUTS)) {
    const n = lists[section].length, spread = Math.min(0.8, 3.25 / (n - 1)), R = 9.9;
    for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2) * spread, out = V(Math.sin(a), 0, -Math.cos(a)); card(section, i, V(cx, h + HIGH, cz).addScaledVector(out, R), out.clone().negate()); }
  }
  scene.add(...copies(['board steel', 'board frame', 'board lights'].map((k) => scenery[k]), land.looks, boards));

  // Only the cards near the visitor hold a full-size picture; the rest wait as plain cards.
  const pool = [], scale = small ? 0.72 : 1; let current = null, stamp = 0, lastArt = 0, began = 0;
  const paintCard = (c, now) => { const g = c.slot.g; g.setTransform(scale, 0, 0, scale, 0, 0); drawCard(g, c.item, now); c.slot.map.needsUpdate = true; };
  function dress(c, now) {
    c.used = ++stamp; if (c.slot) return;
    let slot;
    if (pool.length < (small ? 5 : 7)) { const cv = canvas(CW * scale, CH * scale, () => {}); slot = { g: cv.getContext('2d'), map: texture(cv) }; pool.push(slot); }
    else { const old = cards.filter((k) => k.slot).sort((a, b) => a.used - b.used)[0]; slot = old.slot; old.slot = null; old.mesh.material.map = restMap; }
    c.slot = slot; c.mesh.material.map = slot.map; c.mesh.material.needsUpdate = true; paintCard(c, now);
  }

  // ---- The route ----
  // `s` is the visitor's place in a section: 2 is the third card, 2.5 is half way to the fourth. It holds still at each card so the text can be read.
  const last = (section) => spots[section].length - 1, travel = (u) => { const k = clamp((u - 0.13) / 0.74); return k * k * k * (k * (k * 6 - 15) + 10); };
  const busAt = (s) => { const i = Math.floor(s); return -(i + travel(s - i)) * GAP - 7.6; };
  let where = 'experience', s = 0;
  vehicles.at(busAt(0));
  return {
    scene, cards, spots, vehicles, travel,
    label: (section, i) => spots[section][i].card.item,
    show(section, i, now) { const near = spots[section]; for (const k of [2, -1, 1, 0]) if (near[i + k]) dress(near[i + k].card, 9); current = near[i].card; began = now; },
    // Moves the bus. `cut` places it without driving there.
    place(section, at, cut) { where = section; s = clamp(at, -0.4, last(section) + 0.4); if (cut && section === 'experience') vehicles.at(busAt(s)); },
    // Behind the bus, for the ride between two stops.
    chase(tall) {
      const z = busAt(s), a = heading(z), f = V(-Math.sin(a), 0, -Math.cos(a)), r = V(Math.cos(a), 0, -Math.sin(a)), p = V(roadX(z), 0, z).addScaledVector(r, 1.3), ahead = V(roadX(z - 11), 1.5, z - 11);
      return { pos: p.clone().addScaledVector(f, tall ? -11 : -8.4).addScaledVector(r, tall ? -0.9 : -1.75).setY(tall ? 3 : 2.35), look: p.clone().addScaledVector(f, 5).lerp(ahead, tall ? 0.3 : 0.55).setY(tall ? 1.1 : 1.42) };
    },
    update(now, dt, eye, look) {
      time.value = now; sky.dome.position.copy(eye); sky.dome.updateMatrixWorld(); sea.position.x = eye.x; sea.position.z = eye.z; land.update(now); land.trim(eye); vehicles.trim(eye);
      const speed = vehicles.drive(where === 'experience' ? busAt(s) : busAt(0), dt, now); vehicles.flow(where === 'experience' ? eye.z : busAt(0), dt, now);
      focus.copy(look).sub(eye).setY(0).normalize().multiplyScalar(15).add(eye).setY(0); shine(focus);
      if (current?.item.art && now - lastArt > 1 / 15) { lastArt = now; paintCard(current, now - began); }
      return speed;
    },
  };
}
