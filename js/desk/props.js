// Everything on and around the desk, modelled from simple shapes. One unit is about 10 cm.
import {
  AdditiveBlending, BoxGeometry, CatmullRomCurve3, CircleGeometry, Color, CylinderGeometry, DoubleSide, Euler, ExtrudeGeometry, Group,
  InstancedMesh, LatheGeometry, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, Object3D, PlaneGeometry,
  PointLight, RoundedBoxGeometry, Shape, SphereGeometry, SpotLight, ShaderMaterial, TorusGeometry, TubeGeometry, Vector2, Vector3,
} from '../../vendor/three.min.js';
import * as tex from './textures.js';

const mat = (color, roughness = 0.7, extra = {}) => new MeshStandardMaterial({ color, roughness, ...extra });
const mesh = (geo, material, x = 0, y = 0, z = 0, cast = true) => {
  const m = new Mesh(geo, material);
  m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true;
  return m;
};
const box = (w, h, d, r = 0.05) => new RoundedBoxGeometry(w, h, d, 3, r);
// Printed things glow very slightly so their text stays readable outside the lamp light.
const printed = (c, glow = 0.3) => {
  const map = tex.texture(c);
  return new MeshStandardMaterial({ map, roughness: 0.9, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: glow });
};
const lathe = (points, material, segments = 40) => mesh(new LatheGeometry(points.map(([x, y]) => new Vector2(x, y)), segments), material);

let shadowMap;
export function groundShadow(w, d) {
  shadowMap ??= tex.texture(tex.softShadow());
  const m = new Mesh(new PlaneGeometry(w, d), new MeshBasicMaterial({ map: shadowMap, transparent: true, depthWrite: false, opacity: 0.75 }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.012;
  return m;
}

export function room(win) {
  const g = new Group();
  const wall = new Shape([[-22, -8], [22, -8], [22, 14], [-22, 14]].map((p) => new Vector2(...p)));
  wall.holes.push(new Shape([[win.l, win.b], [win.l, win.t], [win.r, win.t], [win.r, win.b]].map((p) => new Vector2(...p))));
  const wallMap = tex.texture(tex.plaster('#b59a7a'), { repeat: [0.12, 0.12] });
  g.add(mesh(new ExtrudeGeometry(wall, { depth: 0.7, bevelEnabled: false }), mat(0xffffff, 0.95, { map: wallMap }), 0, 0, -4.7, false));

  const deskMap = tex.texture(tex.wood('#8c5e3a', '#3d2110', 3, 3));
  const top = mesh(box(22, 0.42, 8.6, 0.08), mat(0xffffff, 0.48, { map: deskMap }), 0, -0.21, -0.1);
  g.add(top);
  const dark = mat(0x3b1f12, 0.7);
  g.add(mesh(box(21, 1.5, 0.3), dark, 0, -1.15, 3.7));
  for (const x of [-10, 10]) g.add(mesh(box(0.7, 8, 0.7), dark, x, -4.4, 3.5));

  // Window frame
  const frame = mat(0xffffff, 0.6, { map: tex.texture(tex.wood('#a9683a', '#4a2412', 8, 1)) });
  const w = win.r - win.l, h = win.t - win.b, cx = (win.l + win.r) / 2, cy = (win.b + win.t) / 2;
  const bar = (bw, bh, x, y, z = -4.2, d = 0.35) => g.add(mesh(box(bw, bh, d, 0.04), frame, x, y, z));
  bar(w + 0.6, 0.34, cx, win.t + 0.05); bar(0.34, h, win.l, cy); bar(0.34, h, win.r, cy);
  bar(0.3, h, cx, cy); bar(w, 0.16, cx, win.b + h * 0.68, -4.25, 0.2);
  bar(w + 1.1, 0.24, cx, win.b - 0.05, -3.75, 1.1);
  g.add(mesh(box(0.13, 0.6, 0.16, 0.05), mat(0xc58b3c, 0.3, { metalness: 0.9 }), cx, cy - 0.7, -3.95));

  // Gara cloth curtains
  const cloth = mat(0xffffff, 0.95, { map: tex.texture(tex.gara(), { repeat: [1.2, 1.6] }), side: DoubleSide });
  const rail = mesh(new CylinderGeometry(0.07, 0.07, w + 5, 12), mat(0x2a1a12, 0.4), cx, win.t + 0.75, -3.5);
  rail.rotation.z = Math.PI / 2; g.add(rail);
  for (const [x, cw, phase] of [[win.l - 0.85, 2.5, 0], [win.r + 0.7, 2.1, 2]]) {
    const geo = new PlaneGeometry(cw, 8.4, 64, 10), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) / cw, v = p.getY(i) / 8.4 + 0.5;
      p.setZ(i, Math.sin(u * 27 + phase) * 0.17 * (1.15 - v * 0.4) + Math.sin(u * 11 + v * 3) * 0.06);
    }
    geo.computeVertexNormals();
    g.add(mesh(geo, cloth, x, win.t - 3.5, -3.45));
  }
  return g;
}

export function computer(screen, sw, sh) {
  const g = new Group(), shell = mat(0xd9cdb2, 0.62), dark = mat(0x1a1714, 0.5), teal = mat(0x2f6b63, 0.5);
  g.add(mesh(box(4.5, 1.05, 3.8, 0.1), shell, 0, 0.55, -0.4), groundShadow(7, 6.2));
  // Disk drive
  g.add(mesh(box(1.9, 0.5, 0.06, 0.02), mat(0xbfb296, 0.6), 1.05, 0.62, 1.5));
  g.add(mesh(box(1.5, 0.09, 0.05, 0.01), dark, 1.05, 0.68, 1.53));
  const led = mesh(new SphereGeometry(0.045, 12, 8), new MeshBasicMaterial({ color: 0x66ff88 }), 0.35, 0.46, 1.54, false);
  g.add(led);
  for (let i = 0; i < 7; i++) g.add(mesh(box(0.06, 0.55, 0.05, 0.01), dark, -1.9 + i * 0.16, 0.58, 1.5));
  g.add(mesh(box(0.34, 0.24, 0.12, 0.04), teal, -0.35, 0.5, 1.52));
  // Monitor
  const y = 1.12 + 1.85;
  g.add(mesh(new CylinderGeometry(1.1, 1.3, 0.2, 40), shell, 0, 1.16, -0.4));
  g.add(mesh(box(4.1, 3.6, 0.9, 0.16), shell, 0, y + 0.08, 0.7));
  g.add(mesh(box(3.5, 3.1, 2.2, 0.35), shell, 0, y + 0.05, -0.7));
  for (let i = 0; i < 9; i++) g.add(mesh(box(2.6, 0.035, 0.05, 0.01), dark, 0, y + 1.62, 0.1 - i * 0.16));
  // Bezel: a frame that slopes in to the glass
  const outer = new Shape([[-1.86, -1.36], [1.86, -1.36], [1.86, 1.44], [-1.86, 1.44]].map((p) => new Vector2(...p)));
  outer.holes.push(new Shape([[-sw / 2, -sh / 2], [-sw / 2, sh / 2], [sw / 2, sh / 2], [sw / 2, -sh / 2]].map(([a, b]) => new Vector2(a * 0.985, b * 0.985 + 0.04))));
  g.add(mesh(new ExtrudeGeometry(outer, { depth: 0.1, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 3 }), mat(0x2b2722, 0.45), 0, y + 0.12, 1.1));
  screen.position.set(0, y + 0.16, 1.165); g.add(screen);
  const plate = printed(tex.canvas(512, 64, (c) => { c.fillStyle = '#d9cdb2'; c.fillRect(0, 0, 512, 64); c.fillStyle = '#2f6b63'; c.font = '700 44px Barlow'; c.fillText('ITSoloWils', 6, 47); }), 0.05);
  g.add(mesh(new PlaneGeometry(1.4, 0.175), plate, -1.2, y - 1.46, 1.16, false));
  for (const x of [1.25, 1.6]) { const k = mesh(new CylinderGeometry(0.1, 0.1, 0.1, 20), dark, x, y - 1.46, 1.18); k.rotation.x = Math.PI / 2; g.add(k); }

  // Keyboard
  const kb = new Group(); kb.position.set(0, 0, 2.35); kb.rotation.x = 0.07;
  kb.add(mesh(box(4.1, 0.2, 1.45, 0.07), shell, 0, 0.14, 0), groundShadow(5, 2.4));
  const rows = [14, 14, 13, 12], keys = new InstancedMesh(box(0.23, 0.12, 0.23, 0.035), mat(0xffffff, 0.6), 60), o = new Object3D();
  let i = 0;
  rows.forEach((n, r) => { for (let k = 0; k < n; k++) { o.position.set(-1.8 + r * 0.06 + k * 0.268, 0.28, -0.52 + r * 0.265); o.scale.set(1, 1, 1); o.updateMatrix(); keys.setMatrixAt(i, o.matrix); keys.setColorAt(i++, new Color(k === 0 || k === n - 1 ? 0x9c927d : 0xe9dfc8)); } });
  o.position.set(-0.1, 0.28, 0.54); o.scale.set(7, 1, 1); o.updateMatrix(); keys.setMatrixAt(i, o.matrix); keys.setColorAt(i++, new Color(0xe9dfc8));
  keys.count = i; keys.castShadow = keys.receiveShadow = true; kb.add(keys); g.add(kb);
  g.userData = { screenY: y + 0.16, screenZ: 1.2, slot: new Vector3(1.05, 0.68, 1.5), led };
  return g;
}

export function lamp() {
  const g = new Group(), paint = mat(0x2b7a5b, 0.32, { metalness: 0.25 }), brass = mat(0xb98a45, 0.35, { metalness: 0.9 });
  g.add(lathe([[0, 0], [1.02, 0], [1.05, 0.1], [0.9, 0.2], [0.2, 0.28], [0, 0.28]], paint), groundShadow(3.2, 3.2));
  const arm = (a, b) => { const c = new CatmullRomCurve3([a, b]); return mesh(new TubeGeometry(c, 2, 0.065, 10), brass); };
  const p0 = new Vector3(0, 0.25, 0), p1 = new Vector3(-0.75, 2.4, -0.2), p2 = new Vector3(0.55, 4.15, 0.25);
  g.add(arm(p0, p1), arm(p1, p2), mesh(new SphereGeometry(0.15, 16, 12), brass, ...p1.toArray()));
  const head = new Group(); head.position.copy(p2); head.rotation.set(0.3, 0, 0.42);
  const shade = lathe([[0.2, 0.32], [0.3, 0.28], [0.42, 0.05], [1.0, -0.85], [1.04, -0.9]], paint); shade.material = paint.clone(); shade.material.side = DoubleSide;
  const inside = lathe([[0.28, 0.22], [0.4, 0.03], [0.97, -0.84]], new MeshBasicMaterial({ color: 0xffc98a, side: DoubleSide })); inside.castShadow = false;
  shade.castShadow = false;
  const bulb = mesh(new SphereGeometry(0.27, 20, 14), new MeshBasicMaterial({ color: 0xfff0cf }), 0, -0.4, 0, false);
  head.add(shade, inside, bulb, mesh(new CylinderGeometry(0.2, 0.22, 0.3, 20), brass, 0, 0.36, 0)); g.add(head);

  const spot = new SpotLight(0xffbe82, 21, 30, 1.05, 0.8, 0.85);
  spot.position.set(0.75, 3.95, 0.4); spot.target.position.set(4.6, 0, 1.6);
  spot.castShadow = true; spot.shadow.mapSize.set(2048, 2048); spot.shadow.bias = -0.0006; spot.shadow.normalBias = 0.03; spot.shadow.radius = 5;
  spot.shadow.camera.near = 0.6; spot.shadow.camera.far = 24;
  const wallGlow = new PointLight(0xffa766, 16, 16, 1.5); wallGlow.position.set(0.3, 4.9, -0.4);
  g.add(spot, spot.target, wallGlow);
  g.userData.setPower = (v) => {
    spot.intensity = 21 * v; wallGlow.intensity = 16 * v;
    bulb.material.color.setRGB(0.12 + 2.2 * v, 0.1 + 1.7 * v, 0.08 + 1.05 * v); inside.material.color.setRGB(0.1 + 1.0 * v, 0.07 + 0.62 * v, 0.04 + 0.28 * v);
  };
  return g;
}

export function mug() {
  const g = new Group(), clay = mat(0xe8e0d0, 0.35);
  g.add(lathe([[0, 0], [0.5, 0], [0.56, 0.06], [0.56, 1.12], [0.52, 1.15], [0.48, 1.1], [0.48, 0.2], [0, 0.16]], clay), groundShadow(1.9, 1.9));
  for (const [y, c] of [[0.42, 0x1eb53a], [0.56, 0xffffff], [0.7, 0x0072c6]]) g.add(mesh(new CylinderGeometry(0.565, 0.565, 0.14, 40, 1, true), mat(c, 0.4), 0, y, 0, false));
  const coffee = mesh(new CircleGeometry(0.48, 32), mat(0x1c0d06, 0.12), 0, 0.98, 0, false); coffee.rotation.x = -Math.PI / 2; g.add(coffee);
  const handle = mesh(new TorusGeometry(0.3, 0.075, 12, 24, Math.PI), clay, 0.55, 0.58, 0); handle.rotation.z = -Math.PI / 2; g.add(handle);
  const steam = new Mesh(new PlaneGeometry(1.1, 2.4), new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending, uniforms: { time: { value: 0 } },
    vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform float time; varying vec2 v;
      void main(){ float s=0.; for(int i=0;i<3;i++){ float k=float(i); float x=v.x-.5+sin(v.y*(5.+k*2.)-time*(.9+k*.2)+k*2.)*.13*v.y;
        s+=smoothstep(.1+.08*v.y,.0,abs(x))*.33; }
        gl_FragColor=vec4(vec3(1.,.86,.7)*s*smoothstep(0.,.15,v.y)*pow(1.-v.y,1.6)*.2,1.); }`,
  }));
  steam.position.y = 2.2; g.add(steam); g.userData.steam = steam;
  return g;
}

export function plant() {
  const g = new Group(), r = tex.random(31), pot = mat(0xb4532f, 0.85);
  g.add(lathe([[0, 0], [0.95, 0], [1.28, 1.35], [1.4, 1.4], [1.42, 1.72], [1.28, 1.74], [1.2, 1.5], [0, 1.45]], pot), groundShadow(4.4, 4.4));
  const greens = [0x2f6b34, 0x3f8040, 0x28592f].map((c) => mat(c, 0.55, { side: DoubleSide }));
  // Banana-style leaves, bent along their length
  for (let i = 0; i < 15; i++) {
    const len = 2.6 + r() * 1.9, wide = 0.5 + r() * 0.35, geo = new PlaneGeometry(wide * 2, len, 6, 18), p = geo.attributes.position;
    const droop = 0.5 + r() * 0.9;
    for (let j = 0; j < p.count; j++) {
      const t = p.getY(j) / len + 0.5, side = p.getX(j) / wide;
      const w = Math.max(0, Math.sin(Math.min(1, t * 1.03) * Math.PI)) ** 0.6 * (t < 0.12 ? 0.25 : 1), a = t * droop * 1.7;
      p.setXYZ(j, side * wide * w, (Math.sin(a) / (droop * 1.7)) * len, ((1 - Math.cos(a)) / (droop * 1.7)) * len + Math.abs(side) * 0.13 * w + Math.sin(t * 26) * 0.012);
    }
    geo.computeVertexNormals();
    const leaf = mesh(geo, greens[i % 3], 0, 1.45, 0);
    leaf.rotation.set(0.12 + r() * 0.3, i * 2.4 + r(), 0, 'YXZ'); g.add(leaf);
  }
  return g;
}

export function photo(image) {
  const g = new Group();
  g.add(mesh(box(2.0, 2.3, 0.14, 0.04), mat(0x2a1710, 0.4), 0, 1.15, 0));
  const c = tex.canvas(512, 600, (ctx) => { ctx.fillStyle = '#f4ecdc'; ctx.fillRect(0, 0, 512, 600); if (image) ctx.drawImage(image, 44, 60, 424, 480); });
  g.add(mesh(new PlaneGeometry(1.72, 2.02), printed(c, 0.12), 0, 1.15, 0.075, false));
  return g;
}

export function books() {
  const g = new Group(), list = [['Internal Control', '#7a2e2a', 2.5], ['Data Engineering', '#1f4c66', 2.7], ['Networks', '#c08a2e', 2.4], ['Machine Learning', '#2f6b4a', 2.6]];
  let y = 0;
  list.forEach(([title, colour, w], i) => {
    const h = 0.34 + (i % 2) * 0.1, b = new Group();
    b.add(mesh(box(w, h, 1.8, 0.04), mat(colour, 0.7), 0, h / 2, 0), mesh(box(w - 0.1, h - 0.1, 1.72, 0.01), mat(0xe8dcc0, 0.95), 0.08, h / 2, 0.02));
    const c = tex.canvas(512, 72, (ctx) => { ctx.fillStyle = colour; ctx.fillRect(0, 0, 512, 72); ctx.fillStyle = '#f3e6c8'; ctx.font = '700 50px Barlow'; ctx.fillText(title, 26, 54); });
    b.add(mesh(new PlaneGeometry(w - 0.1, h - 0.04), printed(c, 0.1), 0, h / 2, 0.905, false));
    b.position.y = y; b.rotation.y = [0.06, -0.05, 0.09, -0.02][i]; y += h; g.add(b);
  });
  g.add(groundShadow(3.8, 3)); g.userData.top = y;
  return g;
}

export function toyBus() {
  const g = new Group(), white = mat(0xf0ece2, 0.35), blue = mat(0x1f5fa8, 0.35), glass = mat(0x18222c, 0.15), black = mat(0x141414, 0.8);
  g.add(mesh(box(2.1, 0.44, 0.74, 0.08), blue, 0, 0.42, 0), mesh(box(2.06, 0.5, 0.7, 0.1), white, 0, 0.83, 0), groundShadow(2.8, 1.5));
  for (const z of [-0.352, 0.352]) for (let i = 0; i < 5; i++) g.add(mesh(box(0.31, 0.26, 0.02, 0.005), glass, -0.74 + i * 0.37, 0.86, z, false));
  g.add(mesh(box(0.02, 0.3, 0.56, 0.005), glass, 1.03, 0.84, 0, false));
  for (const x of [-0.62, 0.66]) for (const z of [-0.33, 0.33]) { const w = mesh(new CylinderGeometry(0.19, 0.19, 0.14, 24), black, x, 0.19, z); w.rotation.x = Math.PI / 2; g.add(w); }
  for (const z of [-0.25, 0.25]) g.add(mesh(new SphereGeometry(0.06, 10, 8), new MeshBasicMaterial({ color: 0xfff0c0 }), 1.05, 0.42, z, false));
  return g;
}

export function disk({ label, colour, number }) {
  const g = new Group();
  g.add(mesh(box(1.22, 1.26, 0.09, 0.035), mat(0x24262c, 0.55)));
  g.add(mesh(box(0.62, 0.38, 0.105, 0.01), mat(0xb9bdc2, 0.3, { metalness: 0.85 }), 0, -0.43, 0));
  const c = tex.canvas(512, 380, (x) => {
    tex.paperTexture(x, 512, 380, '#f6eedb');
    x.fillStyle = colour; x.fillRect(0, 0, 512, 92);
    x.fillStyle = '#fff'; x.font = '700 58px Barlow'; x.fillText(String(number), 28, 67);
    x.fillStyle = '#2a211a'; x.font = `700 ${label.length > 9 ? 78 : 96}px Kalam`;
    tex.wrap(x, label, 470).forEach((l, i) => x.fillText(l, 26, 188 + i * 92));
  });
  g.add(mesh(new PlaneGeometry(1.04, 0.77), printed(c, 0.22), 0, 0.2, 0.048, false));
  return g;
}

export function diskTray(width) {
  const g = new Group(), w = mat(0xffffff, 0.6, { map: tex.texture(tex.wood('#6d3d20', '#2a120a', 12, 1)) });
  g.add(mesh(box(width, 0.16, 1.0), w, 0, 0.09, 0), mesh(box(width, 0.26, 0.1), w, 0, 0.22, 0.46), mesh(box(width, 0.6, 0.1), w, 0, 0.36, -0.46), groundShadow(width * 1.25, 2.1));
  return g;
}

function sheet({ title, entries, page }) {
  return tex.canvas(1040, 1400, (g, w, h) => {
    tex.paperTexture(g, w, h, '#f5ecd8');
    g.strokeStyle = '#9db4c855'; g.lineWidth = 2;
    for (let y = 214; y < h; y += 46) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    g.fillStyle = '#22314f'; g.font = '700 86px Kalam'; g.fillText(title, 70, 178);
    g.textAlign = 'right'; g.font = '400 36px Kalam'; g.fillText(page, w - 70, 172); g.textAlign = 'left';
    // Shrink the text a little if an edited sheet runs long.
    for (let s = 1.32; s > 0.6; s -= 0.04) {
      const plan = []; let y = 214;
      for (const e of entries) {
        y += 50 * s; plan.push([e.time, `700 ${31 * s}px Barlow`, '#a8432f', y]);
        g.font = `700 ${43 * s}px Kalam`; for (const l of tex.wrap(g, e.title, w - 140)) { y += 47 * s; plan.push([l, g.font, '#22314f', y]); }
        g.font = `400 ${34 * s}px Kalam`; for (const l of tex.wrap(g, e.text, w - 140)) { y += 41 * s; plan.push([l, g.font, '#3c4456', y]); }
        y += 16 * s;
      }
      if (y > h - 40 && s > 0.65) continue;
      for (const [t, f, c, py] of plan) { g.font = f; g.fillStyle = c; g.fillText(t, 70, py); }
      break;
    }
  });
}

export function clipboard(sheets) {
  const g = new Group();
  g.add(mesh(box(2.9, 3.95, 0.09, 0.05), mat(0xffffff, 0.7, { map: tex.texture(tex.wood('#7a4a26', '#3a1c0c', 6, 1)) }), 0, 0, -0.06));
  const pages = sheets.map((s, i) => {
    const pivot = new Group(); pivot.position.set(0, 1.72, 0.03 - i * 0.012 + 0.03);
    const front = mesh(new PlaneGeometry(2.62, 3.53), printed(sheet({ ...s, page: `${i + 1} / ${sheets.length}` }), 0.3), 0, -1.765, 0, false);
    pivot.add(front); g.add(pivot);
    return pivot;
  });
  const steel = mat(0xc3c6c9, 0.25, { metalness: 0.95 });
  g.add(mesh(box(1.25, 0.24, 0.16, 0.05), steel, 0, 1.86, 0.08), mesh(box(0.55, 0.3, 0.1, 0.05), steel, 0, 2.02, 0.05));
  g.userData.pages = pages;
  return g;
}

export function phone(lines) {
  const g = new Group(), body = mat(0x23456b, 0.4), key = mat(0xdfe5ea, 0.5);
  g.add(mesh(box(1.5, 3.3, 0.42, 0.2), body), mesh(box(1.32, 1.45, 0.06, 0.05), mat(0x0d1116, 0.2), 0, 0.72, 0.2));
  const c = tex.canvas(600, 640, (x) => {
    x.fillStyle = '#a9c26a'; x.fillRect(0, 0, 600, 640); x.fillStyle = '#1b2610';
    x.font = '700 46px Barlow'; x.fillText('Solomon Wilson', 30, 64); x.fillRect(30, 84, 540, 4);
    let y = 146;
    for (const [k, v] of lines) { x.font = '700 34px Barlow'; x.fillText(k, 30, y); x.font = `${v.length > 21 ? 700 : 700} ${v.length > 21 ? 47 : 52}px Barlow`; x.fillText(v, 30, y + 50); y += 118; }
  });
  const map = tex.texture(c);
  g.add(mesh(new PlaneGeometry(1.2, 1.28), new MeshBasicMaterial({ map, color: 0xd8d8d8 }), 0, 0.72, 0.236, false));
  const labels = '123456789*0#';
  for (let i = 0; i < 12; i++) {
    const x = -0.42 + (i % 3) * 0.42, y = -0.5 - Math.floor(i / 3) * 0.3;
    g.add(mesh(box(0.36, 0.21, 0.08, 0.04), key, x, y, 0.23));
    const t = tex.canvas(96, 64, (k) => { k.fillStyle = '#dfe5ea'; k.fillRect(0, 0, 96, 64); k.fillStyle = '#23303c'; k.font = '700 50px Barlow'; k.textAlign = 'center'; k.fillText(labels[i], 48, 50); });
    g.add(mesh(new PlaneGeometry(0.2, 0.13), printed(t, 0.1), x, y, 0.274, false));
  }
  g.add(mesh(box(0.3, 0.13, 0.08, 0.05), mat(0x4caf6a, 0.4), -0.42, -0.2, 0.23), mesh(box(0.3, 0.13, 0.08, 0.05), mat(0xc8503c, 0.4), 0.42, -0.2, 0.23), mesh(box(0.3, 0.18, 0.08, 0.08), key, 0, -0.2, 0.23));
  g.add(mesh(new CylinderGeometry(0.1, 0.12, 0.6, 16), body, 0.5, 1.85, -0.02));
  return g;
}

export function board(cards) {
  const g = new Group(), W = 5.6, H = 3.9;
  g.add(mesh(new PlaneGeometry(W, H), mat(0xffffff, 0.95, { map: tex.texture(tex.cork()) }), 0, 0, 0.05, false));
  const wood = mat(0xffffff, 0.55, { map: tex.texture(tex.wood('#7c4526', '#32160a', 4, 1)) });
  for (const [w, h, x, y] of [[W + 0.3, 0.2, 0, H / 2], [W + 0.3, 0.2, 0, -H / 2], [0.2, H, W / 2, 0], [0.2, H, -W / 2, 0]]) g.add(mesh(box(w, h, 0.18, 0.03), wood, x, y, 0.08));
  const tints = ['#f7efd9', '#f3dfae', '#dbe8dc', '#f3d3c3', '#f7efd9', '#d5e2ee'], pins = [0xc8402f, 0x1f5fa8, 0xe0a92e];
  const spots = cards.slice(0, 6).map(({ title, text }, i) => {
    const c = tex.canvas(660, 640, (x, w, h) => {
      tex.paperTexture(x, w, h, tints[i]);
      x.fillStyle = '#26314a'; x.font = '700 66px Kalam'; let y = 118;
      for (const l of tex.wrap(x, title, w - 84)) { x.fillText(l, 42, y); y += 68; }
      x.fillStyle = '#3a3f4b'; x.font = '400 43px Kalam'; y += 16;
      for (const l of tex.wrap(x, text, w - 84)) { x.fillText(l, 42, y); y += 53; }
    });
    const card = new Group(), px = (i % 3 - 1) * 1.77, py = (i < 3 ? 1 : -1) * 0.89;
    card.position.set(px, py, 0.1); card.rotation.z = [0.02, -0.025, 0.03, -0.03, 0.015, -0.015][i];
    card.add(mesh(new PlaneGeometry(1.66, 1.61), printed(c, 0.34), 0, 0, 0), mesh(new SphereGeometry(0.075, 16, 12), mat(pins[i % 3], 0.3), 0, 0.72, 0.07));
    g.add(card);
    return new Vector3(px, py, 0.1);
  });
  g.userData.spots = spots;
  return g;
}
export const flat = (turn) => new Euler(-Math.PI / 2, 0, turn);
