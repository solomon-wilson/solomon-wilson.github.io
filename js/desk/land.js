// The coast road outside Freetown: road, beach, hillside, houses, palms, boats and everything along the verge. One unit is about 1.2 m.
import {
  BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, DoubleSide, Group, InstancedBufferAttribute, InstancedMesh, Mesh, MeshStandardMaterial, Object3D, PlaneGeometry,
  ShaderMaterial, TubeGeometry, Vector3,
} from '../../vendor/three.min.js';
import { haze, SEA, tail } from './air.js';
import { picture, shaded } from './models.js';
import { random } from './textures.js';

export const UNIT = 0.86;                                   // models are in metres
const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
const smooth = (a, b, t) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); };

// The road bends gently, then turns left round the headland. The shaders use the same shapes, so both versions must match.
export const roadX = (z) => 6.5 * Math.sin(z * 0.034) - 0.0035 * Math.max(0, -300 - z) ** 2;
const shoreX = (z) => roadX(z) + 24.5 + 2.2 * Math.sin(z * 0.05 + 1) + 1.3 * Math.sin(z * 0.13);
export const shoreGlsl = `
float roadAt(float z){ float b=max(0.,-300.-z); return 6.5*sin(z*.034)-.0035*b*b; }
float offShore(vec2 p){ return p.x-(roadAt(p.y)+24.5+2.2*sin(p.y*.05+1.)+1.3*sin(p.y*.13)); }`;

// Viewpoints for the other sections: two on knolls above the town, two on piers over the sea. [x, z, height]
export const LOOKOUTS = { about: [-62, 34, 24], projects: [100, 10, 0], services: [-70, -128, 25], contact: [98, -170, 0] };
const rough = (x, z) => Math.sin(x * 0.071 + z * 0.043 + 1) * 0.5 + Math.sin(x * 0.033 - z * 0.057 + 4) * 0.7 + Math.sin(x * 0.15 + z * 0.12) * 0.22 + Math.sin(z * 0.19 - x * 0.09 + 2) * 0.18;
export function ground(x, z) {
  const dx = x - roadX(z); let y = -0.05;
  if (dx > 6) { const e = x - shoreX(z); y = Math.min(-0.05, SEA + (e < 0 ? -e * 0.128 : -e * 0.1)); y += Math.sin(x * 0.7 + z * 0.4) * 0.035 * smooth(8, 12, dx); }
  else if (dx < -8) { const d = -dx - 8; y += 9 * smooth(0, 42, d) + 25 * smooth(28, 165, d) + rough(x, z) * (0.5 + 3.2 * smooth(10, 70, d)) * smooth(1, 14, d); }
  for (const [cx, cz, h] of Object.values(LOOKOUTS)) if (h) y += (h - 0.35 - y) * (1 - smooth(11, 34, Math.hypot(x - cx, z - cz)));
  return y;
}

function terrain(maps, small) {
  const cols = [-250, -205, -170, -142, -122, -108, -96, -85, -75, -66, -58, -51, -45, -39, -34, -29.5, -25.5, -22, -19, -16.4, -14, -12, -10.4, -9.2, -8, -6.5, -4.6, -2.5, 0, 2.5, 4.4, 6, 7.4, 8.6, 9.8, 11, 12.4, 14, 15.8, 17.6, 19.4, 21, 22.6, 24.2, 26, 28.5, 32, 38, 48];
  const step = small ? 3.4 : 2.4, rows = Math.ceil(560 / step), w = cols.length, pos = new Float32Array(w * (rows + 1) * 3), index = [];
  for (let j = 0; j <= rows; j++) { const z = 95 - j * step; for (let i = 0; i < w; i++) { const x = roadX(z) + cols[i], k = (j * w + i) * 3; pos[k] = x; pos[k + 1] = Math.abs(cols[i]) < 3 ? -0.09 : ground(x, z); pos[k + 2] = z; if (i && j) { const a = j * w + i; index.push(a - w - 1, a, a - 1, a - w - 1, a - w, a); } } }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(pos, 3)); g.setIndex(index); g.computeVertexNormals();
  const m = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { sandMap: { value: maps.sand }, sandN: { value: maps.sandN }, waves: { value: maps.tarN } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; uniform sampler2D sandMap, sandN, waves; ${shoreGlsl}`)
      .replace('#include <color_fragment>', `vec2 q = vW.xz; float dx = q.x - roadAt(q.y), e = offShore(q); vec3 s1 = texture2D(sandMap, q * .16).rgb, s2 = texture2D(sandMap, q.yx * .037).rgb; float big = texture2D(sandMap, q * .011).r;
        vec3 sand = s1 * (.55 + .72 * s2.r) * vec3(.98, .90, .80); float speck = s1.r * 1.6 + s2.g - 1.45;
        vec3 earth = mix(vec3(.235,.135,.085), vec3(.155,.100,.068), smoothstep(.3,.9,s2.r)) * (.6 + s1.r * .7), grass = mix(vec3(.050,.068,.020), vec3(.105,.110,.035), s2.r) * (.4 + s1.r * 1.1);
        float left = smoothstep(-1., -4., dx), up = smoothstep(-9., -15., dx); vec3 land = mix(earth, grass, smoothstep(.05, .40, speck + up * .55 + (big - .5) * 2.2 + smoothstep(-3.4, -5.2, dx) * .22));
        float tuft = smoothstep(5.8, 7.4, dx) * smoothstep(13., 8.5, dx) * smoothstep(.10, .36, speck + (big - .5) * 1.8); vec3 ground_ = mix(mix(sand, grass * 1.25, tuft * .8), land, left);
        float wet = smoothstep(-4.6, -1.6, e + (s2.r - .5) * 3.); ground_ = mix(ground_, sand * vec3(.36,.34,.35), wet * (1. - left)); diffuseColor.rgb = ground_;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(.96, .16, wet * (1. - left));')
      .replace('#include <normal_fragment_maps>', 'vec2 b = (texture2D(sandN, q * .16).xy - .5) * mix(1.3, .55, left) + (texture2D(sandN, q.yx * .43).xy - .5) * mix(.5, .9, left); b *= mix(1., .12, wet) * mix(1., .35, smoothstep(12., 70., length(vViewPosition))); normal = normalize(normal + mat3(viewMatrix) * vec3(b.x, 0., -b.y));');
  };
  const mesh = new Mesh(g, m); mesh.receiveShadow = true; return mesh;
}

function road(maps) {
  const half = 2.6, pos = [], uv = [], index = []; let run = 0, last = null, j = 0;
  for (let z = 95; z >= -455; z -= 1.6, j++) {
    const x = roadX(z), dx = roadX(z - 0.5) - roadX(z + 0.5), l = Math.hypot(dx, 1), sx = 1 / l, sz = dx / l; if (last) run += Math.hypot(x - last[0], z - last[1]); last = [x, z];
    for (const s of [-1, -0.5, 0, 0.5, 1]) { pos.push(x + sx * half * s, 0.012 - 0.035 * s * s, z + sz * half * s); uv.push(half * s, run); }
    if (j) for (let i = 0; i < 4; i++) { const a = j * 5 + i; index.push(a - 5, a - 4, a, a - 4, a + 1, a); }
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); g.setIndex(index); g.computeVertexNormals();
  const m = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, transparent: true, polygonOffset: true, polygonOffsetFactor: -2 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tar: { value: maps.tar }, tarN: { value: maps.tarN }, sandMap: { value: maps.sand } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vR;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvR = uv;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vR; uniform sampler2D tar, tarN, sandMap;')
      .replace('#include <color_fragment>', `vec2 q = vR * .30; vec3 c = texture2D(tar, q).rgb, wide = texture2D(sandMap, vR * .045).rgb; vec3 nn = texture2D(tarN, q).xyz; float x = abs(vR.x); vec4 dust = texture2D(sandMap, vR * .21);
        float wheel = exp(-pow((x - .70) / .26, 2.)) + exp(-pow((x - 1.92) / .26, 2.)); c *= mix(1.12, .74, clamp(wheel, 0., 1.)) * (.62 + wide.r * .55); c *= 1. - .22 * exp(-pow((x - 1.3) / .22, 2.)) * smoothstep(.4, .8, wide.r);
        float worn = smoothstep(.10, .34, c.r + (wide.g - .45) * .5 + (dust.r - .5) * .35), paint = smoothstep(.055, .04, x) * step(fract(vR.y / 5.2), .46) + smoothstep(.052, .038, abs(x - 2.34)); c = mix(c, vec3(.70,.66,.58) * (.7 + dust.r * .4), clamp(paint, 0., 1.) * mix(.38, .95, worn));
        float drift = smoothstep(1.75, 2.75, x + (dust.r - .55) * 1.5 + (wide.r - .5) * 1.1); c = mix(c, dust.rgb * vec3(.86,.72,.60) * .8, drift * .85); diffuseColor = vec4(c, smoothstep(2.6, 2.42, x + (dust.r - .5) * .35));`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(nn.z * mix(1., .74, clamp(wheel, 0., 1.)), .95, drift);')
      .replace('#include <normal_fragment_maps>', 'vec2 b = (nn.xy - .5) * .62 * (1. - drift * .6) * mix(1., .25, smoothstep(8., 45., length(vViewPosition))); normal = normalize(normal + mat3(viewMatrix) * vec3(b.x, 0., -b.y));');
  };
  const mesh = new Mesh(g, m); mesh.receiveShadow = true; return mesh;
}

// ---- Placing many copies ----
const o = new Object3D();
// Long rows are cut into stretches of road, so that only the stretches in view are drawn.
export function copies(parts, looks, spots, { cast = true, tint, whole, near = 1e4 } = {}) {
  if (!whole && spots.length > 8) { const by = {}; spots.forEach((s, i) => (by[Math.floor(s.z / 75)] ??= []).push({ ...s, pick: s.pick ?? i })); return Object.values(by).flatMap((list) => copies(parts, looks, list, { cast, tint, near, whole: true })); }
  return parts.map((p) => {
    const m = new InstancedMesh(p.geometry, looks[p.mat], spots.length); m.castShadow = cast; m.receiveShadow = true;
    spots.forEach((s, i) => { o.position.set(s.x, s.y, s.z); o.rotation.set(s.tilt ?? 0, s.turn ?? 0, s.roll ?? 0, 'YXZ'); o.scale.setScalar((s.size ?? 1) * UNIT); o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (tint?.[p.mat]) m.setColorAt(i, tint[p.mat][Math.floor((s.pick ?? i) % tint[p.mat].length)]); });
    m.computeBoundingSphere(); m.userData.far = near; return m;
  });
}

// Pictures of trees that always turn to face the visitor.
function woods(atlas, spots) {
  const g = new PlaneGeometry(1, 1); g.translate(0, 0.5, 0); const m = new InstancedMesh(g, new ShaderMaterial({ uniforms: { atlas: { value: atlas } }, side: DoubleSide, vertexShader: `attribute vec4 what; varying vec2 v; varying vec3 way; varying float shade;
      void main(){ vec3 at=instanceMatrix[3].xyz; float size=what.y; vec3 to=cameraPosition-at; vec3 r=normalize(vec3(to.z,0.,-to.x)); float flip=what.z; vec3 p=at+r*position.x*size*flip+vec3(0.,position.y*size-.035*size,0.); float n=what.x; v=vec2((mod(n,4.)+uv.x*.98+.01)/4.,(1.-floor(n/4.)+uv.y*.98+.01)/2.); shade=what.w; way=p-cameraPosition; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    fragmentShader: `uniform sampler2D atlas; varying vec2 v; varying vec3 way; varying float shade; ${haze}
      void main(){ vec4 c=texture2D(atlas,v,-.6); if(c.a<.42) discard; float far=length(way); float k=1.-exp(-pow(far*.0033,2.)); vec3 col=c.rgb/max(c.a,.6)*shade; col.r=mix(col.r,min(col.r,col.g*.92),.85); col.b*=.9; col=mix(col,hazeColour(way/far),k); gl_FragColor=vec4(col,1.); ${tail} }` }), spots.length);
  const what = new Float32Array(spots.length * 4); spots.forEach((s, i) => { o.position.set(s.x, s.y, s.z); o.rotation.set(0, 0, 0); o.scale.setScalar(1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); what.set([s.kind, s.size, s.flip, s.shade], i * 4); });
  g.setAttribute('what', new InstancedBufferAttribute(what, 4)); m.frustumCulled = false; return m;
}

export async function createLand(models, { stops, gap, side, time, small }) {
  const get = (n, colour = true) => picture(`world/${n}.webp`, { colour, repeat: true });
  const [sand, sandN, tar, tarN, frond, atlas] = await Promise.all([get('sand'), get('sand-n', false), get('tar'), get('tar-n', false), picture('world/frond.webp'), picture('world/trees.webp')]);
  const maps = { sand, sandN, tar, tarN }, r = random(3), group = new Group(), std = (color, roughness, extra) => new MeshStandardMaterial({ color, roughness, ...extra });
  group.add(terrain(maps, small), road(maps));

  const grime = 'float g_ = fract(sin(dot(floor(vAt.xy * 9.), vec2(12.98, 78.23))) * 43758.5) * .06; diffuseColor.rgb *= .84 + .16 * smoothstep(0., 1.6, vAt.y) - g_;';
  const looks = {
    galvanised: shaded(std(0x9a9ca0, 0.42, { metalness: 0.85 }), { key: 'galv' }), frame: shaded(std(0x16181c, 0.5, { metalness: 0.4 }), { key: 'frame' }), 'lamp warm': std(0x2a1c10, 0.4, { emissive: 0xffb465, emissiveIntensity: 5 }), concrete: shaded(std(0xb9aa98, 0.9), { key: 'conc', paint: grime }),
    wood: shaded(std(0x6b5242, 0.85), { key: 'wood', paint: 'diffuseColor.rgb *= .7 + .5 * fract(sin(floor(vAt.x * 26.) * 12.9 + floor(vAt.z * 3.) * 4.1) * 437.5);' }), cap: std(0x5a3a2c, 0.25), rock: shaded(std(0x4a423e, 0.8), { key: 'rock', paint: 'diffuseColor.rgb *= .75 + .5 * smoothstep(-.3, .6, vAt.y); roughnessFactor = mix(.25, .85, smoothstep(-.2, .35, vAt.y));' }),
    trunk: shaded(std(0x8a7460, 0.92), { key: 'trunk', paint: 'float ring_ = fract(vAt.y * 5.2 + sin(atan(vAt.z, vAt.x) * 2.) * .08); diffuseColor.rgb *= .62 + .5 * smoothstep(0., .35, ring_) * smoothstep(1.02, .8, ring_) + .12 * sin(vAt.y * 3.1);' }), nut: shaded(std(0x6d7a30, 0.55), { key: 'nut' }),
    frond: shaded(new MeshStandardMaterial({ map: frond, alphaTest: 0.4, side: DoubleSide, roughness: 0.55, color: 0xd6e2c0 }), { key: 'frond', uniforms: { time }, move: '{ vec3 at_ = instanceMatrix[3].xyz; float s_ = uv.x * uv.x; transformed += vec3(sin(time * 1.1 + at_.z + position.y * 2.), sin(time * 1.7 + at_.x + position.x * 3.) * .6, cos(time * .9 + position.x * 2.)) * .11 * s_; }', paint: 'diffuseColor.rgb *= .75 + .5 * vOpen;' }),
    hull: shaded(std(0xffffff, 0.55), { key: 'hull', paint: `{ float y_ = vAt.y - .34 * pow(abs(vAt.z) / 4.3, 2.6) * step(vAt.z, 0.) * 2.6 - .12 * pow(max(vAt.z, 0.) / 4.3, 2.4); vec3 low_ = vec3(.055,.10,.17), mid_ = diffuseColor.rgb, top_ = vec3(.72,.66,.52); vec3 c_ = mix(low_, mid_, step(.42, y_)); c_ = mix(c_, top_, step(.70, y_) * step(y_, .76)); c_ = mix(c_, vec3(.70,.32,.05), step(.76, y_) * step(y_, .84));
      float w_ = fract(sin(dot(floor(vec2(vAt.z * 5., vAt.y * 22.)), vec2(12.98, 78.23))) * 43758.5); c_ *= .80 + .28 * w_; c_ = mix(c_, vec3(.17,.12,.09), step(.90, w_) * .7); diffuseColor.rgb = c_; }` }), net: std(0x1f5a55, 0.95),
    wall: shaded(std(0xffffff, 0.92), { key: 'wall', paint: 'diffuseColor.rgb *= .70 + .30 * smoothstep(0., 2.2, vAt.y) - .10 * fract(sin(dot(floor(vAt.xz * 2.) + floor(vAt.y * 1.5), vec2(12.98, 78.23))) * 43758.5);' }), roof: shaded(std(0xffffff, 0.6, { metalness: 0.25 }), { key: 'roof', paint: 'diffuseColor.rgb *= .78 + .22 * step(.5, fract((vAt.x + vAt.z) * 3.2)) - .2 * fract(sin(dot(floor(vAt.xz * 1.3), vec2(12.98, 78.23))) * 43758.5);' }), opening: std(0x12161c, 0.18), window: std(0x1a1208, 0.4, { emissive: 0xffa347, emissiveIntensity: 2.4 }),
  };
  const S = models.scenery, pick = (...names) => names.map((n) => S[n]).filter(Boolean), put = (list) => group.add(...list);
  const along = (z, dx) => { const x = roadX(z) + dx; return { x, y: ground(x, z), z }; }, heading = (z) => Math.atan2(roadX(z - 0.5) - roadX(z + 0.5), -1) + Math.PI;

  // The verge: a railing on the sea side, lamps, poles with wires.
  const open = (z) => { const i = Math.round(-z / gap); return i >= 0 && i < stops && side(i) > 0 && Math.abs(z + i * gap) < 4.2; };
  const rails = []; for (let z = 70; z > -400; z -= 3 * UNIT) if (!open(z)) rails.push({ ...along(z, 3.05), y: -0.03, turn: heading(z) }); put(copies(pick('rail post', 'rail bars'), looks, rails, { near: small ? 90 : 190 }));
  const lamps = []; for (let i = -1; i < stops + 2; i++) { const z = -i * gap - 10.2; lamps.push({ ...along(z, 3.45), y: -0.05, turn: Math.PI + heading(z) }); } put(copies(pick('lamp pole', 'lamp light'), looks, lamps));
  const poles = []; for (let i = -2; i < stops + 3; i++) { const z = -i * gap - 6.5; poles.push({ ...along(z, -8.7), turn: heading(z) + r() * 0.06, roll: (r() - 0.5) * 0.05 }); } put(copies(pick('pole'), looks, poles, { near: small ? 130 : 260 })); if (!small) put(copies(pick('pole caps'), looks, poles, { near: 70, cast: false }));
  for (const dx of [-0.72, 0, 0.72]) { const line = []; poles.forEach((p, i) => { const q = poles[i + 1]; for (let k = 0; k < (q ? 8 : 1); k++) { const t = k / 8, m = q ?? p; line.push(V(p.x + (m.x - p.x) * t + dx * UNIT, p.y + (m.y - p.y) * t + 8.38 * UNIT - Math.sin(Math.PI * t) * 0.55, p.z + (m.z - p.z) * t)); } }); group.add(new Mesh(new TubeGeometry(new CatmullRomCurve3(line, false, 'catmullrom', 0), line.length * 2, 0.014, 4), std(0x0c0c0e, 0.6))); }

  // Palms on the sand and along the verge, never between the visitor and a card.
  const palms = [[], [], []], far = small ? 1 : 2;
  for (let i = -1; i < stops + 3; i++) { const k = -side(i), z0 = -i * gap; for (let j = 0; j < far + 1; j++) { const z = z0 - 3 - r() * 14, dx = 9.5 + r() * 7; palms[(i + j + 3) % 3].push({ ...along(z, dx), turn: r() * 6.3, size: 0.85 + r() * 0.35 }); } if (k < 0) palms[i % 3 < 0 ? 0 : i % 3].push({ ...along(z0 - 5 - r() * 6, -10.5 - r() * 3), turn: r() * 6.3, size: 0.9 + r() * 0.3 }); }
  for (const [cx, cz, h] of Object.values(LOOKOUTS)) if (h) for (let j = 0; j < 6; j++) { const a = -1.5 + j * 0.6, d = 15 + r() * 7, x = cx + Math.sin(a) * d, z = cz - Math.cos(a) * d; palms[j % 3].push({ x, y: ground(x, z), z, turn: r() * 6.3, size: 0.75 + r() * 0.35 }); }
  palms.forEach((spots, i) => { spots.forEach((s) => { s.y -= 0.12; }); put(copies(pick(`palm${i} trunk`, `palm${i} crown`), looks, spots, { near: small ? 170 : 1e4 })); if (!small) put(copies(pick(`palm${i} nuts`), looks, spots, { near: 80 })); });

  // The town on the hillside, and trees between the houses.
  const clear = (x, z, d) => Object.values(LOOKOUTS).every(([cx, cz]) => Math.hypot(x - cx, z - cz) > d), homes = [[], [], [], [], []], taken = [];
  for (let n = 0; n < 1400 && taken.length < (small ? 130 : 230); n++) { const z = 60 - r() * 480, dx = -17 - r() ** 1.5 * 190, x = roadX(z) + dx; if (!clear(x, z, 27) || taken.some(([a, b]) => Math.hypot(a - x, b - z) < 9.5)) continue; taken.push([x, z]); homes[Math.floor(r() * 5)].push({ x, y: ground(x + 4, z) - 0.1, z, turn: Math.PI / 2 + (r() - 0.5) * 0.7 - (r() < 0.25 ? Math.PI / 2 : 0), size: 0.85 + r() * 0.3, pick: Math.floor(r() * 97) }); }
  const c = (...list) => list.map((h) => new Color(h)), tint = { wall: c(0xcdb9a0, 0xc8c3b4, 0xd29b72, 0xa9b8bd, 0xd8cfae, 0xb98a7a, 0x9fb09a, 0xe0d8cc), roof: c(0x7a3a26, 0x8d8b8a, 0x6b3626, 0x43566a, 0x9a9690, 0x5d2f24) };
  homes.forEach((spots, i) => { if (spots.length) put(copies(pick(`house${i} wall`, `house${i} roof`, `house${i} dark`, `house${i} lit`), looks, spots, { cast: false, tint })); });
  const trees = [], tree = (x, z, kind, size) => trees.push({ x, y: ground(x, z), z, kind, size, flip: r() < 0.5 ? -1 : 1, shade: 0.75 + r() * 0.5 });
  for (let n = 0; n < (small ? 800 : 1700); n++) { const z = 70 - r() * 500, dx = -13 - r() ** 1.2 * 215, x = roadX(z) + dx; if (clear(x, z, 21) && taken.every(([a, b]) => Math.hypot(a - x, b - z) > 4.6 && !(x > a && x < a + 15 && Math.abs(b - z) < 5.5))) tree(x, z, Math.floor(r() * 6), 5 + r() * 6.5); }
  for (let n = 0; n < (small ? 260 : 620); n++) { const z = 60 - r() * 440, left = r() < 0.62, dx = left ? -9.4 - r() * 6 : 8.4 + r() * 4.5, x = roadX(z) + dx; tree(x, z, 6 + Math.floor(r() * 2), left ? 1 + r() * 1.9 : 0.6 + r() * 0.8); }
  for (const [cx, cz, h] of Object.values(LOOKOUTS)) if (h) for (let j = 0; j < 40; j++) { const a = r() * 6.3, d = 11.5 + r() * 9; tree(cx + Math.sin(a) * d, cz + Math.cos(a) * d, 6 + (j % 2), 1 + r() * 1.6); }
  // Low scrub on the verge, kept out of the line between a visitor and a card.
  for (let n = 0; n < (small ? 120 : 300); n++) { const z = 50 - r() * 440, i = Math.round(-z / gap), near = z + i * gap; if (side(i) < 0 && near > -1.5 && near < 12) continue; const x = roadX(z) - 3.5 - r() * 5.5; tree(x, z, 6 + Math.floor(r() * 2), 0.28 + r() * 0.5); }
  group.add(woods(atlas, trees));

  // The shore: boats pulled up on the sand, boats at anchor, rocks at the water's edge.
  const paint = { hull: c(0x8f2a1c, 0x1f6f5e, 0xc98a1c, 0x2b5c9a, 0xb8b2a2) }, beached = [], boats = [];
  for (let i = 0; i < 9; i++) { const z = 12 - i * 36 - r() * 14, dx = 15.5 + r() * 3.4, s = along(z, dx); beached.push({ ...s, y: s.y + 0.02, turn: 1.1 + r() * 0.9, roll: 0.16 * (r() < 0.5 ? -1 : 1), tilt: 0.05, pick: i }); }
  put(copies(pick('boat hull', 'boat wood', 'boat net'), looks, beached, { tint: paint, near: small ? 120 : 260 }));
  const afloat = []; for (let i = 0; i < 9; i++) { const z = -14 - i * 38 - r() * 16; afloat.push({ x: roadX(z) + 38 + r() * 34, y: SEA - 0.28, z, turn: 0.6 + r() * 1.8, pick: i + 2 }); }
  boats.push(...copies(pick('boat hull', 'boat wood', 'boat net'), looks, afloat, { tint: paint, cast: false, whole: true })); put(boats);
  const rocks = [[], [], []]; for (let n = 0; n < 74; n++) { const z = 50 - r() * 470, e = -1.5 + r() * 7, x = shoreX(z) + e; if (Math.sin(z * 0.045) > 0.1) rocks[n % 3].push({ x, y: ground(x, z) + 0.1, z, turn: r() * 6.3, size: 0.4 + r() * 1.5 }); } rocks.forEach((s, i) => put(copies(pick(`rock${i}`), looks, s, { near: small ? 80 : 170 })));

  // The viewpoints: a round concrete deck with a railing.
  const deckLook = looks.concrete.clone(); deckLook.onBeforeCompile = () => {}; deckLook.customProgramCacheKey = () => 'deck'; const ring = [];
  for (const [cx, cz, h] of Object.values(LOOKOUTS)) {
    const top = new Mesh(new CylinderGeometry(8.4, 8.2, 0.5, 72), deckLook), lip = new Mesh(new CylinderGeometry(8.62, 8.62, 0.16, 72), deckLook); top.position.set(cx, h - 0.27, cz); lip.position.set(cx, h - 0.16, cz); top.receiveShadow = lip.receiveShadow = true; group.add(top, lip);
    for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2; ring.push({ x: cx + Math.sin(a) * 8.3, y: h, z: cz + Math.cos(a) * 8.3, turn: a }); }
    if (!h) { const legs = new InstancedMesh(new CylinderGeometry(0.42, 0.42, 6, 14), deckLook, 9); for (let i = 0; i < 9; i++) { const a = (i / 8) * Math.PI * 2, d = i === 8 ? 0 : 6.2; o.position.set(cx + Math.sin(a) * d, -3.4, cz + Math.cos(a) * d); o.rotation.set(0, 0, 0); o.scale.setScalar(1); o.updateMatrix(); legs.setMatrixAt(i, o.matrix); } group.add(legs); }
  }
  put(copies(pick('rail post', 'rail bars'), looks, ring.map((s) => ({ ...s, turn: s.turn }))));

  // Boats at anchor rise and fall.
  return {
    group, looks,
    // Small things far down the road are not worth drawing.
    trim(eye) { for (const m of group.children) if (m.userData.far < 1e4) { const b = m.boundingSphere, far = Math.hypot(b.center.x - eye.x, b.center.z - eye.z) - b.radius; m.visible = far < m.userData.far; } },
    update(now) { if (small) return; afloat.forEach((s, i) => { o.position.set(s.x, s.y + Math.sin(now * 0.8 + i * 2) * 0.09, s.z); o.rotation.set(Math.sin(now * 0.7 + i) * 0.035, s.turn, Math.sin(now * 0.9 + i * 3) * 0.06, 'YXZ'); o.scale.setScalar(UNIT); o.updateMatrix(); for (const b of boats) b.setMatrixAt(i, o.matrix); }); for (const b of boats) b.instanceMatrix.needsUpdate = true; },
  };
}
