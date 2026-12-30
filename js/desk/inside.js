// The world inside the headset: dawn over the sea off Freetown. Experience is a bus route; the other sections are lookouts along the coast.
import {
  BackSide, BufferAttribute, BufferGeometry, CatmullRomCurve3, CircleGeometry, Color, CylinderGeometry, DirectionalLight, DoubleSide, FogExp2, Group, HemisphereLight,
  InstancedMesh, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, PlaneGeometry, Scene, ShaderMaterial, SphereGeometry, TorusGeometry, TubeGeometry, Vector3,
} from '../../vendor/three.min.js';
import { canvas, random, texture, wrap } from './textures.js';
import { art } from './art.js';
import { toyBus } from './props.js';

const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
const SUN = V(0.16, 0.085, -1).normalize(), SEA = -4.2, GAP = 19;
export const CARD = { w: 4.6, h: 4.4 };
const INK = '#0f1b40', CREAM = '#fff2dc', AMBER = '#ffbe6b', SOFT = '#c4cdea';
const HORIZON = new Color(0xe09a78);

const skyGlsl = `
  uniform vec3 sun; uniform float time;
  float h2(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
  float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
  float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*n2(p); p=p*2.03+7.1; a*=.5; } return s; }
  vec3 sky(vec3 d){
    float y=max(d.y,0.), s=max(dot(d,sun),0.);
    vec3 c=mix(vec3(.93,.50,.30),vec3(.80,.42,.45),smoothstep(.0,.14,y)); c=mix(c,vec3(.30,.27,.52),smoothstep(.08,.38,y)); c=mix(c,vec3(.07,.10,.29),smoothstep(.3,.85,y));
    c=c*c*.95; c+=vec3(1.,.42,.14)*pow(s,9.)*.30+vec3(1.,.62,.28)*pow(s,70.)*.6;
    return c;
  }`;
const world = 'varying vec3 w; void main(){ vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }';
const tail = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

function strip(points, halfWidth, y) {
  const pos = [], uv = [], ix = []; let run = 0;
  points.forEach((p, i) => {
    const q = points[Math.min(i + 1, points.length - 1)], o = points[Math.max(i - 1, 0)], dx = q.x - o.x, dz = q.z - o.z, l = Math.hypot(dx, dz) || 1;
    if (i) run += p.distanceTo(points[i - 1]);
    for (const s of [-1, 1]) { pos.push(p.x - (dz / l) * halfWidth * s, y, p.z + (dx / l) * halfWidth * s); uv.push(s * 0.5 + 0.5, run); }
    if (i) { const a = i * 2 - 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  });
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); g.setIndex(ix); g.computeVertexNormals();
  return g;
}

function hills() {
  const g = new Group(), r = random(41);
  // [start angle, end angle, distance, height, colour], measured from straight ahead
  for (const [a0, a1, dist, high, colour] of [[-2.7, -0.42, 560, 74, 0xb77a78], [-2.6, -0.62, 430, 60, 0x8b5b72], [-2.5, -0.85, 320, 40, 0x5c4263], [0.55, 2.6, 560, 66, 0xb77a78], [0.8, 2.6, 420, 46, 0x85576f]]) {
    const n = 130, pos = [], ix = [], phase = r() * 20;
    for (let i = 0; i <= n; i++) {
      const u = i / n, a = a0 + (a1 - a0) * u, fade = Math.sin(Math.PI * Math.min(1, Math.max(0, u))) ** 0.7;
      const y = high * fade * (0.55 + 0.25 * Math.sin(u * 9 + phase) + 0.13 * Math.sin(u * 23 + phase * 2) + 0.05 * Math.sin(u * 61 + phase));
      const x = Math.sin(a) * dist, z = -Math.cos(a) * dist; pos.push(x, SEA - 2, z, x, SEA + Math.max(0, y), z);
      if (i) { const k = i * 2 - 2; ix.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
    }
    const geo = new BufferGeometry(); geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); geo.setIndex(ix);
    const c = new Color(colour);
    g.add(new Mesh(geo, new ShaderMaterial({ side: DoubleSide, uniforms: { c: { value: c }, mist: { value: HORIZON }, top: { value: high } }, vertexShader: world,
      fragmentShader: `uniform vec3 c, mist; uniform float top; varying vec3 w; void main(){ float k=clamp((w.y-(${SEA.toFixed(1)}))/(top*.6),0.,1.); gl_FragColor=vec4(mix(mist,c,smoothstep(0.,1.,k)*.92),1.); ${tail} }` })));
  }
  return g;
}

function palmCrown() {
  const pos = [], ix = [], r = random(8), n = 11, seg = 9;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + r() * 0.3, len = 2.3 + r() * 0.8, lift = 0.5 + r() * 0.5;
    for (let i = 0; i <= seg; i++) {
      const t = i / seg, out = Math.sin(t * 1.45) * len * 0.8, y = lift * Math.sin(t * 2.2) - t * t * 1.5, w = 0.34 * Math.sin(Math.min(1, t * 1.04 + 0.05) * Math.PI) ** 0.7;
      const cx = Math.cos(a), cz = Math.sin(a), b = pos.length / 3;
      pos.push(cx * out - cz * w, y - 0.16, cz * out + cx * w, cx * out, y, cz * out, cx * out + cz * w, y - 0.16, cz * out - cx * w);
      if (i < seg) ix.push(b, b + 1, b + 3, b + 1, b + 4, b + 3, b + 1, b + 2, b + 4, b + 2, b + 5, b + 4);
    }
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}

// ---- Cards ----
const CW = 1056, CH = 1010, M = 76;
function drawCard(g, item, t) {
  g.clearRect(0, 0, CW, CH);
  g.save(); g.beginPath(); g.roundRect(4, 4, CW - 8, CH - 8, 54); g.clip();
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

export function createInside(content, small) {
  const scene = new Scene(), time = { value: 0 }, sun = { value: SUN };
  scene.fog = new FogExp2(HORIZON.getHex(), 0.0052);
  const dome = new Mesh(new SphereGeometry(800, 48, 24), new ShaderMaterial({ side: BackSide, depthWrite: false, uniforms: { time, sun }, vertexShader: world,
    fragmentShader: `${skyGlsl} varying vec3 w; void main(){ vec3 d=normalize(w-cameraPosition); vec3 c=sky(d);
      vec2 p=d.xz/(d.y+.12)*1.1; float cl=smoothstep(.48,.86,fbm(p*vec2(.9,1.7)+time*.006))*smoothstep(.015,.16,d.y)*smoothstep(1.,.35,d.y);
      c=mix(c,mix(vec3(.30,.13,.22),vec3(.95,.42,.22),pow(max(dot(d,sun),0.),2.5)),cl*.62);
      float disc=smoothstep(.99885,.9991,dot(d,sun)); c=mix(c,vec3(2.6,1.9,1.1),disc);
      float st=step(.9975,h2(floor(d.xz/(d.y+.3)*170.)))*smoothstep(.45,.9,d.y); c+=st*.5; gl_FragColor=vec4(c,1.); ${tail} }` }));
  dome.frustumCulled = false; dome.renderOrder = -2;
  const sea = new Mesh(new CircleGeometry(780, 64), new ShaderMaterial({ uniforms: { time, sun, mist: { value: HORIZON } }, vertexShader: world,
    fragmentShader: `${skyGlsl} uniform vec3 mist; varying vec3 w; void main(){ vec3 v=w-cameraPosition; float dist=length(v); v/=dist;
      vec2 p=w.xz; float a=1./(1.+dist*.02); vec2 e=vec2(.25,0.);
      #define W(q) (n2(q*.55+time*.35)+n2(q*vec2(1.3,.9)-time*.42)*.5+n2(q*.13+time*.1)*1.4)
      float h=W(p); vec3 n=normalize(vec3((h-W(p+e.xy))*.27*a,1.,(h-W(p+e.yx))*.27*a));
      vec3 r=reflect(v,n); r.y=abs(r.y); float f=pow(1.-max(dot(-v,n),0.),4.);
      vec3 c=mix(vec3(.012,.055,.09),sky(r),.12+.8*f); float s=max(dot(r,sun),0.); c+=vec3(1.5,.85,.42)*(pow(s,260.)*.9+pow(s,34.)*.07);
      c=mix(c,mist,smoothstep(120.,640.,dist)*.85); gl_FragColor=vec4(c,1.); ${tail} }` }));
  sea.rotation.x = -Math.PI / 2; sea.position.y = SEA;
  const light = new DirectionalLight(0xffc48a, 2.4); light.position.copy(SUN).multiplyScalar(50).add(V(10, 26, 30));
  const range = hills();
  scene.add(dome, sea, range, light, new HemisphereLight(0xcfd2ff, 0x9a6a5a, 1.7));

  // ---- What goes where ----
  const stops = content.sheets.flatMap((s) => s.entries.map((e) => ({ group: s.title, time: e.time, title: e.title, text: [e.text] })));
  const lists = {
    experience: stops,
    about: content.about.map((p) => ({ group: 'About', title: p.title, text: p.paragraphs })),
    projects: content.projects.map((p) => ({ group: 'Projects', title: p.title, text: [p.body], stack: p.stack, art: p.art })),
    services: content.services.map((s) => ({ group: 'Services', title: s.title, text: [s.text] })),
    contact: [{ group: 'Contact', title: "Let's talk", rows: content.contacts.map((c) => [c.label, c.value]) }],
  };
  const spots = {}, cards = [];
  const plate = new PlaneGeometry(CARD.w, CARD.h), rest = canvas(64, 62, (g) => { g.fillStyle = INK; g.beginPath(); g.roundRect(0, 0, 64, 62, 4); g.fill(); }), restMap = texture(rest);
  function card(section, i, at, normal) {
    const list = lists[section], m = new Mesh(plate, new MeshBasicMaterial({ map: restMap, transparent: true, fog: true, toneMapped: false }));
    m.position.copy(at); m.lookAt(at.clone().add(normal)); scene.add(m);
    const c = { section, i, mesh: m, at: at.clone(), item: { ...list[i], count: list.length > 1 ? `${i + 1} of ${list.length}` : '' }, used: 0, phase: i * 1.7 }; cards.push(c);
    (spots[section] ??= [])[i] = { at, normal: normal.clone().normalize(), card: c };
  }

  // The route: a causeway that bends gently toward the sun.
  const roadX = (z) => 6.5 * Math.sin(z * 0.034), end = -(stops.length - 1) * GAP - 60, line = [];
  for (let z = 46; z >= end; z -= 2) line.push(V(roadX(z), 0, z));
  const curve = new CatmullRomCurve3(line);
  const tar = new ShaderMaterial({ uniforms: { mist: { value: HORIZON } }, side: DoubleSide, vertexShader: 'varying vec2 v; varying float d; void main(){ v=uv; vec4 p=modelViewMatrix*vec4(position,1.); d=-p.z; gl_Position=projectionMatrix*p; }',
    fragmentShader: `uniform vec3 mist; varying vec2 v; varying float d; void main(){ float x=abs(v.x-.5)*2.; vec3 c=mix(vec3(.17,.14,.20),vec3(.25,.19,.23),smoothstep(.2,.9,x));
      float dash=step(x,.035)*step(fract(v.y/3.),.55); float edge=smoothstep(.87,.885,x)*(1.-smoothstep(.915,.93,x)); c=mix(c,vec3(1.4,.86,.40),dash); c=mix(c,vec3(.95,.85,.74),edge); c=mix(c,mist,1.-exp(-pow(d*.0052,2.))); gl_FragColor=vec4(c,1.); ${tail} }` });
  const kerb = new MeshStandardMaterial({ color: 0xcaa58c, roughness: 0.9 });
  const road = new Mesh(strip(line, 2.1, 0.02), tar), deck = new Mesh(strip(line, 2.45, -0.04), kerb); scene.add(road, deck);
  for (const s of [-1, 1]) scene.add(new Mesh(new TubeGeometry(new CatmullRomCurve3(line.filter((_, i) => i % 3 === 0).map((p) => V(p.x + s * 2.4, -0.2, p.z))), 160, 0.24, 6), kerb));
  const o = new Object3D(), pillars = new InstancedMesh(new CylinderGeometry(0.34, 0.42, 5, 10), kerb, 80); let count = 0;
  for (let z = 40; z > end && count < 80; z -= 9.5) for (const s of [-1.5, 1.5]) { if (count >= 80) break; o.position.set(roadX(z) + s, -2.7, z); o.updateMatrix(); pillars.setMatrixAt(count++, o.matrix); }
  pillars.count = count; scene.add(pillars);

  const pole = new MeshStandardMaterial({ color: 0xf6e6d2, roughness: 0.4 });
  const side = (i) => (i % 2 ? 1 : -1);
  stops.forEach((s, i) => {
    const z = -i * GAP, x = roadX(z), k = side(i), at = V(x + k * 5.4, 2.95, z); card('experience', i, at, V(-k * 0.26, 0, 1));
    const year = s.time.match(/\d{4}/)?.[0]; if (!year) return;
    const post = new Mesh(new CylinderGeometry(0.06, 0.06, 4.2, 10), pole); post.position.set(x + k * 2.38, 2.1, z - 0.3); scene.add(post);
    const sign = new Mesh(new CircleGeometry(0.58, 40), new MeshBasicMaterial({ map: texture(canvas(256, 256, (g) => { g.fillStyle = AMBER; g.fillRect(0, 0, 256, 256); g.strokeStyle = INK; g.lineWidth = 12; g.beginPath(); g.arc(128, 128, 112, 0, 7); g.stroke(); g.fillStyle = INK; g.textAlign = 'center'; g.font = '700 104px Barlow'; g.fillText(year, 128, 164); })), toneMapped: false })); sign.position.set(x + k * 2.38, 4.5, z - 0.28); scene.add(sign);
  });
  // The lookouts: cards in an arc around a round deck.
  const islands = [];
  for (const [name, cx, cz] of [['about', -96, 30], ['projects', 100, 10], ['services', -104, -150], ['contact', 98, -170]]) {
    const n = lists[name].length, R = 9.4, spread = 0.56, deckTop = new Mesh(new CylinderGeometry(7.2, 6.4, 0.7, 64), kerb); deckTop.position.set(cx, -0.35, cz);
    const ring = new Mesh(new TorusGeometry(6.8, 0.07, 8, 90), new MeshBasicMaterial({ color: 0xffb65c })); ring.rotation.x = Math.PI / 2; ring.position.set(cx, 0.03, cz); const leg = new Mesh(new CylinderGeometry(3, 4.6, 5, 40), kerb); leg.position.set(cx, -3, cz); scene.add(deckTop, ring, leg);
    islands.push([cx, cz]);
    for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2) * spread, out = V(Math.sin(a), 0, -Math.cos(a)); card(name, i, V(cx, 2.95, cz).addScaledVector(out, R), out.clone().negate()); }
  }
  // Palms on sandbanks.
  const r = random(3), palms = []; for (let i = 0; i < stops.length + 2; i++) { const k = -side(i), z = 6 - i * GAP; for (let j = 0; j < 2 + (i % 2); j++) palms.push([roadX(z) + k * (8.5 + r() * 9), z + r() * 8, 0.95 + r() * 0.6]); }
  for (const [x, z] of islands) for (let j = 0; j < 7; j++) { const a = -1.25 + j * 0.42, far = 14 + r() * 5; palms.push([x + Math.sin(a) * far, z - Math.cos(a) * far, 1 + r() * 0.6]); }   // behind the cards, never in front
  const trunks = new InstancedMesh(new CylinderGeometry(0.11, 0.2, 7, 7), new MeshStandardMaterial({ color: 0x5b3d33, roughness: 0.95 }), palms.length), crowns = new InstancedMesh(palmCrown(), new MeshStandardMaterial({ color: 0x2f5a3c, roughness: 0.7, side: DoubleSide }), palms.length), banks = new InstancedMesh(new SphereGeometry(1, 20, 10), new MeshStandardMaterial({ color: 0xd9ae83, roughness: 1 }), palms.length);
  palms.forEach(([x, z, s], i) => {
    const tilt = (r() - 0.5) * 0.24, a = r() * 6; o.scale.setScalar(s); o.rotation.set(0, a, tilt); o.position.set(x, SEA + 3.3 * s, z); o.updateMatrix(); trunks.setMatrixAt(i, o.matrix);
    o.position.add(V(0, 3.5 * s, 0).applyQuaternion(o.quaternion)); o.updateMatrix(); crowns.setMatrixAt(i, o.matrix); o.rotation.set(0, a, 0); o.position.set(x, SEA - 0.1, z); o.scale.set(3.4 * s, 0.6, 2.7 * s); o.updateMatrix(); banks.setMatrixAt(i, o.matrix); o.scale.setScalar(1);
  });
  scene.add(trunks, crowns, banks);

  const bus = toyBus(true); bus.scale.setScalar(1.55); scene.add(bus);
  let along = 0, goal = 0;
  const parkAt = (i) => -i * GAP - 3.4;
  function placeBus() { const z = along, x = roadX(z), dx = roadX(z - 0.5) - x; bus.position.set(x, 0.02, z); bus.rotation.y = Math.PI / 2 + Math.atan2(-dx, 0.5); }
  along = goal = parkAt(-0.6); placeBus();

  // Only the cards near the visitor hold a full-size picture; the rest wait as plain cards.
  const pool = [], scale = small ? 0.72 : 1; let current = null, stamp = 0, lastArt = 0, began = 0;
  const paintCard = (c, now) => { const g = c.slot.g; g.setTransform(scale, 0, 0, scale, 0, 0); drawCard(g, c.item, now); c.slot.map.needsUpdate = true; };
  function dress(c, now) {
    c.used = ++stamp; if (c.slot) return;
    let slot;
    if (pool.length < (small ? 5 : 7)) { const cv = canvas(CW * scale, CH * scale, () => {}); slot = { g: cv.getContext('2d'), map: texture(cv) }; pool.push(slot); }
    else { const old = cards.filter((k) => k.slot).sort((a, b) => a.used - b.used)[0]; slot = old.slot; old.slot = null; old.mesh.material.map = restMap; }
    slot.owner = c; c.slot = slot; c.mesh.material.map = slot.map; c.mesh.material.needsUpdate = true; paintCard(c, now);
  }
  return {
    scene, cards, bus, spots,
    size: (section) => spots[section]?.length ?? 1,
    label: (section, i) => spots[section][i].card.item,
    show(section, i, now) {
      const near = spots[section]; for (const k of [2, -1, 1, 0]) if (near[i + k]) dress(near[i + k].card, 9);
      current = near[i].card; began = now; if (section === 'experience') goal = parkAt(i);
    },
    jump() { along = goal; placeBus(); },
    update(now, dt) {
      time.value = now; dome.position.copy(this.eye ?? V()); dome.updateMatrixWorld(); range.position.set(this.eye?.x ?? 0, 0, (this.eye?.z ?? 0));
      if (Math.abs(goal - along) > 0.01) { along += (goal - along) * Math.min(1, dt * 1.9); placeBus(); bus.position.y = 0.02 + Math.sin(now * 14) * 0.012; }
      for (const c of cards) c.mesh.position.y = c.at.y + Math.sin(now * 0.7 + c.phase) * 0.05;
      if (current?.item.art && now - lastArt > 1 / 15) { lastArt = now; paintCard(current, now - began); }
    },
  };
}
