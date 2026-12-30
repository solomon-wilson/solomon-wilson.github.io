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

// `back` is how far behind the desk the window wall stands.
export function room(win, back, { wood, plaster }) {
  const g = new Group(), desk = new Group(); g.add(desk);
  const wall = new Shape([[-34, -12], [34, -12], [34, 22], [-34, 22]].map((p) => new Vector2(...p)));
  wall.holes.push(new Shape([[win.l, win.b], [win.l, win.t], [win.r, win.t], [win.r, win.b]].map((p) => new Vector2(...p))));
  const wallLook = mat(0xa39684, 0.9);
  wallLook.onBeforeCompile = (s) => {
    s.uniforms.plaster = { value: plaster };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWall;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWall = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWall; uniform sampler2D plaster;').replace('#include <color_fragment>', 'vec3 near_ = texture2D(plaster, vWall.xy * .13).rgb, wide_ = texture2D(plaster, vWall.yx * .031).rgb; diffuseColor.rgb *= (.55 + .5 * wide_.b) * (.86 + .16 * near_.b);')
      .replace('#include <normal_fragment_maps>', 'normal = normalize(normal + vec3((near_.xy - .5) * .85 + (wide_.xy - .5) * .3, 0.));');
  };
  g.add(mesh(new ExtrudeGeometry(wall, { depth: 0.7, bevelEnabled: false }), wallLook, 0, 0, -4.7, false));

  const varnish = (color, extra) => new MeshPhysicalMaterial({ color, map: wood, roughness: 0.55, clearcoat: 0.55, clearcoatRoughness: 0.24, ...extra });
  desk.add(mesh(box(22, 0.42, 6.4, 0.08), varnish(0xbfb27c, { clearcoat: 0.35 }), 0, -0.21, 0.9)); desk.position.z = -back;
  const dark = mat(0x3b1f12, 0.7);
  desk.add(mesh(box(21, 9, 0.3), dark, 0, -4.9, 3.4));

  // Window frame
  const frame = varnish(0xb8a89c);
  const w = win.r - win.l, h = win.t - win.b, cx = (win.l + win.r) / 2, cy = (win.b + win.t) / 2;
  const bar = (bw, bh, x, y, z = -4.2, d = 0.35) => g.add(mesh(box(bw, bh, d, 0.04), frame, x, y, z));
  bar(w + 0.6, 0.34, cx, win.t + 0.05); bar(0.34, h, win.l, cy); bar(0.34, h, win.r, cy);
  bar(0.3, h, cx, cy); bar(w, 0.16, cx, win.b + h * 0.68, -4.25, 0.2);
  bar(w + 1.1, 0.24, cx, win.b - 0.05, -3.75, 1.1);
  g.add(mesh(box(0.13, 0.6, 0.16, 0.05), mat(0xc58b3c, 0.3, { metalness: 0.9 }), cx, cy - 0.7, -3.95));

  // Gara cloth curtains
  const drop = win.t - win.b + 3;
  const cloth = mat(0xffffff, 0.95, { map: tex.texture(tex.gara(), { repeat: [1.2, 1.6] }), side: DoubleSide });
  const rail = mesh(new CylinderGeometry(0.07, 0.07, w + 5, 12), mat(0x2a1a12, 0.4), cx, win.t + 0.75, -3.5);
  rail.rotation.z = Math.PI / 2; g.add(rail);
  for (const [x, cw, phase] of [[win.l - 1.1, 3.6, 0], [win.r + 1.1, 3.6, 2]]) {
    const geo = new PlaneGeometry(cw, drop, 64, 10), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) / cw, v = p.getY(i) / drop + 0.5;
      p.setZ(i, Math.sin(u * 27 + phase) * 0.17 * (1.15 - v * 0.4) + Math.sin(u * 11 + v * 3) * 0.06);
    }
    geo.computeVertexNormals();
    g.add(mesh(geo, cloth, x, win.t + 0.7 - drop / 2, -3.45));
  }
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
  const coffee = mesh(new CircleGeometry(0.48, 32), mat(0x2a1206, 0.55), 0, 0.98, 0, false); coffee.rotation.x = -Math.PI / 2; g.add(coffee);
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

// `plain` leaves out the soft shadow, which only suits a desk.
export function toyBus() {
  const g = new Group(), white = mat(0xf0ece2, 0.35), blue = mat(0x1f5fa8, 0.35), glass = mat(0x18222c, 0.15), black = mat(0x141414, 0.8);
  g.add(mesh(box(2.1, 0.44, 0.74, 0.08), blue, 0, 0.42, 0), mesh(box(2.06, 0.5, 0.7, 0.1), white, 0, 0.83, 0)); g.add(groundShadow(2.8, 1.5));
  for (const z of [-0.352, 0.352]) for (let i = 0; i < 5; i++) g.add(mesh(box(0.31, 0.26, 0.02, 0.005), glass, -0.74 + i * 0.37, 0.86, z, false));
  g.add(mesh(box(0.02, 0.3, 0.56, 0.005), glass, 1.03, 0.84, 0, false));
  for (const x of [-0.62, 0.66]) for (const z of [-0.33, 0.33]) { const w = mesh(new CylinderGeometry(0.19, 0.19, 0.14, 24), black, x, 0.19, z); w.rotation.x = Math.PI / 2; g.add(w); }
  for (const z of [-0.25, 0.25]) g.add(mesh(new SphereGeometry(0.06, 10, 8), new MeshBasicMaterial({ color: 0xfff0c0 }), 1.05, 0.42, z, false));
  return g;
}

export const flat = (turn) => new Euler(-Math.PI / 2, 0, turn);
