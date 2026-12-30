// The minibus the visitor follows, and the other traffic on the coast road. The shapes come from tools/scene; the paint is worked out here.
import { Group, InstancedMesh, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, mergeGeometries, Object3D, PlaneGeometry, ShaderMaterial } from '../../vendor/three.min.js';
import { shaded } from './models.js';
import { roadX, UNIT } from './land.js';
import { canvas, texture } from './textures.js';

const std = (color, roughness, extra) => new MeshStandardMaterial({ color, roughness, ...extra });
const noise = 'float n3(vec3 p){ return fract(sin(dot(floor(p), vec3(12.98, 78.23, 37.72))) * 43758.5); } float soft(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(n3(i),n3(i+vec3(1,0,0)),f.x),mix(n3(i+vec3(0,1,0)),n3(i+vec3(1,1,0)),f.x),f.y),mix(mix(n3(i+vec3(0,0,1)),n3(i+vec3(1,0,1)),f.x),mix(n3(i+vec3(0,1,1)),n3(i+vec3(1,1,1)),f.x),f.y),f.z); }';
// Road dust gathers low down and behind the wheels, and makes the paint dull.
const dust = 'float dirt_ = smoothstep(1.05, .25, vAt.y + soft(vAt * 7.) * .45) * .62 + .10 * soft(vAt * vec3(5., 3., 2.)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.30,.19,.115), clamp(dirt_, 0., .75)); roughnessFactor = mix(roughnessFactor, .85, clamp(dirt_ * 1.3, 0., 1.));';

function paint(key, coat, uniforms = {}, head = '') {
  return shaded(new MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.42, metalness: 0, clearcoat: 0.8, clearcoatRoughness: 0.12 }), { key, uniforms, head: noise + head, paint: coat + dust });
}

function sharedLooks() {
  const plate = texture(canvas(256, 64, (g) => { g.fillStyle = '#d8d4c4'; g.fillRect(0, 0, 256, 64); g.strokeStyle = '#1b1b1b'; g.lineWidth = 4; g.strokeRect(5, 5, 246, 54); }));
  return {
    glass: shaded(new MeshStandardMaterial({ color: 0x0b1216, roughness: 0.05, metalness: 0.15, transparent: true, opacity: 0.66, envMapIntensity: 1.3 }), { key: 'glass' }), rubber: shaded(std(0x0c0c0d, 0.75), { key: 'rubber' }), plastic: shaded(std(0x1a1b1e, 0.6), { key: 'plastic', head: noise, paint: dust }), black: shaded(std(0x0a0a0b, 0.9), { key: 'black' }),
    'lamp amber': std(0xc86a12, 0.25), 'lamp white': std(0xcfcfcf, 0.2), 'lamp head': std(0xf2f2f0, 0.12, { emissive: 0xfff0d0, emissiveIntensity: 0.4 }), 'lamp red': std(0x5e0705, 0.22, { emissive: 0xff0a02, emissiveIntensity: 0.25 }), chrome: std(0xd8dade, 0.12, { metalness: 1 }), plate: std(0xffffff, 0.5, { map: plate }),
    seat: shaded(std(0x3a3f55, 0.9), { key: 'seat' }), steel: shaded(std(0x43464b, 0.5, { metalness: 0.7 }), { key: 'steel' }), tarp: shaded(std(0x1d4f8f, 0.55), { key: 'tarp' }), sack: shaded(std(0xb59d74, 0.95), { key: 'sack', head: noise, paint: 'diffuseColor.rgb *= .86 + .2 * step(.5, fract((vAt.x + vAt.y) * 60.)) * step(.5, fract((vAt.z - vAt.y) * 60.));' }), can: shaded(std(0xd9a416, 0.4), { key: 'can' }), rope: shaded(std(0xa08a62, 0.95), { key: 'rope' }),
    tyre: shaded(std(0x131314, 0.92), { key: 'tyre', head: noise, paint: 'float r_ = length(vAt.yz); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.21,.145,.10), .55 * smoothstep(.55, 1., soft(vAt * 14.) * .5 + r_ * 1.6));' }), rim: shaded(std(0xb9bcc0, 0.38, { metalness: 0.75 }), { key: 'rim' }), canvas: shaded(std(0x15241f, 0.8), { key: 'canvas', head: noise, paint: 'diffuseColor.rgb *= .8 + .35 * soft(vAt * vec3(9., 9., 4.));' }),
  };
}

const o = new Object3D();
// Joins the parts that share a surface, so each vehicle needs few drawing steps.
function prepare(parts) {
  const body = {}, wheels = [];
  for (const p of Object.values(parts)) if (p.at) wheels.push(p); else (body[p.mat] ??= []).push(p.geometry);
  return { body: Object.entries(body).map(([mat, list]) => [mat, list.length > 1 ? mergeGeometries(list) : list[0]]), wheels, r: wheels[0].at[0][1] };
}

function build(shape, looks, { shadow = true, plain = false } = {}) {
  const root = new Group(), body = new Group(); root.scale.setScalar(UNIT); root.add(body);
  for (const [mat, g] of shape.body) { if (plain && ['seat', 'black', 'can', 'rope'].includes(mat)) continue; const m = new Mesh(g, looks[mat]); m.castShadow = shadow && !['glass', 'seat', 'black'].includes(mat); m.receiveShadow = mat !== 'glass'; if (mat === 'glass') m.renderOrder = 2; body.add(m); }
  const wheels = shape.wheels.map((p) => { const m = new InstancedMesh(p.geometry, looks[p.mat], p.at.length); m.castShadow = shadow; m.frustumCulled = false; root.add(m); return { m, at: p.at }; });
  let turn = 0;
  const v = { root, body, roll(distance) { turn -= distance / (UNIT * shape.r); for (const w of wheels) { w.at.forEach((p, i) => { const left = p[0] < 0; o.position.set(...p); o.rotation.set(left ? -turn : turn, left ? Math.PI : 0, 0, 'YXZ'); o.scale.setScalar(1); o.updateMatrix(); w.m.setMatrixAt(i, o.matrix); }); w.m.instanceMatrix.needsUpdate = true; } } };
  v.roll(0); return v;
}

// The dark, soft patch under a vehicle, where no light reaches.
const patch = () => new ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, vertexShader: 'varying vec2 v; void main(){ v=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 v; void main(){ vec2 q=abs(v); float a=smoothstep(1.,.52,q.x)*smoothstep(1.,.76,q.y); gl_FragColor=vec4(.02,.015,.02,a*.82); }' });
function underneath(v, w, l, look) { const m = new Mesh(new PlaneGeometry(w, l), look); m.rotation.x = -Math.PI / 2; m.position.y = 0.025; m.renderOrder = 1; v.root.add(m); }

export const heading = (z) => Math.atan2(roadX(z + 0.5) - roadX(z - 0.5), 1);          // the way the road points, as a turn about the upright axis

export function createVehicles(models, { name, small }) {
  const group = new Group(), looks = sharedLooks(), shapes = { bus: prepare(models.minibus), car: prepare(models.car), kekeh: prepare(models.kekeh) }, dark = patch();
  // The name is lettered on the back doors, the way route buses carry a name.
  const sign = texture(canvas(1024, 176, (g) => { g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; let size = 150; do { g.font = `italic 700 ${size}px Barlow`; size -= 4; } while (g.measureText(name).width > 960); g.fillStyle = '#5a1408'; g.fillText(name, 518, 97); g.fillStyle = '#ffd27a'; g.fillText(name, 510, 89); }));
  const busPaint = paint('bus', `vec3 cream_ = vec3(.76,.66,.47), navy_ = vec3(.018,.040,.135), amber_ = vec3(.83,.36,.035); float y_ = vAt.y; vec3 c_ = cream_; c_ = mix(c_, navy_, step(.68, y_) * step(y_, 1.045)); c_ = mix(c_, amber_, step(1.045, y_) * step(y_, 1.085) + step(.64, y_) * step(y_, .68));
    if (vAt.z > 1.9 && abs(vAt.x) < .6) { vec2 t_ = vec2(vAt.x / 1.2 + .5, (vAt.y - .895) / .175); if (t_.y > 0. && t_.y < 1.) { vec4 s_ = texture2D(lettering, t_); c_ = mix(c_, s_.rgb, s_.a); } } diffuseColor.rgb = c_;`, { lettering: { value: sign } }, 'uniform sampler2D lettering;');
  const brake = looks['lamp red'].clone(), bus = build(shapes.bus, { ...looks, paint: busPaint, 'lamp red': brake }); underneath(bus, 2.5, 5.7, dark); group.add(bus.root);

  const lit = looks['lamp head'].clone(); lit.emissiveIntensity = 7;
  const coats = { silver: paint('silver', 'diffuseColor.rgb = vec3(.33,.35,.37);'), taxi: paint('taxi', 'diffuseColor.rgb = mix(vec3(.70,.68,.62), vec3(.85,.46,.03), step(1.02, abs(vAt.z)));'), red: paint('red', 'diffuseColor.rgb = vec3(.28,.022,.018);'), yellow: paint('yellow', 'diffuseColor.rgb = vec3(.83,.45,.03);'), blue: paint('blue', 'diffuseColor.rgb = vec3(.03,.13,.34);') };
  const plan = [['car', 'taxi', 9.5, -30], ['kekeh', 'yellow', 7, -85], ['car', 'silver', 10.5, -150], ['kekeh', 'blue', 7.6, -210]].slice(0, small ? 2 : 4);
  const traffic = plan.map(([shape, coat, speed, z]) => { const v = build(shapes[shape], { ...looks, paint: coats[coat], 'lamp head': lit }, { shadow: !small, plain: small }); underneath(v, shape === 'car' ? 2.4 : 1.7, shape === 'car' ? 4.9 : 3.2, dark); group.add(v.root); return { ...v, speed, z }; });
  // Two that have pulled in at the side.
  const parked = (small ? [] : [['kekeh', 'red', -5.0, -2 * 24 - 13, 0.25], ['car', 'silver', -5.4, -8 * 24 - 12, 0.1], ['kekeh', 'yellow', -4.9, -5 * 24 + 11, 3.0]]).map(([shape, coat, dx, z, turn]) => { const v = build(shapes[shape], { ...looks, paint: coats[coat] }); underneath(v, shape === 'car' ? 2.4 : 1.7, shape === 'car' ? 4.9 : 3.2, dark); v.root.position.set(roadX(z) + dx, -0.05, z); v.root.rotation.y = heading(z) + turn; group.add(v.root); return v; });

  let z = 0, speed = 0, push = 0, pitch = 0;
  const place = (v, at, lane, back) => { const a = heading(at); v.root.position.set(roadX(at) + lane * Math.cos(a), 0.0, at - lane * Math.sin(a)); v.root.rotation.y = a + (back ? Math.PI : 0); };
  return {
    group, bus, parked,
    at: (at) => { z = at; speed = 0; place(bus, z, 1.3); },
    drive(to, dt, now) {
      const moved = to - z, v = dt > 0 ? -moved / dt : 0, gain = dt > 0 ? (v - speed) / dt : 0; z = to; speed += (v - speed) * Math.min(1, dt * 8); push += (Math.max(-9, Math.min(9, gain)) - push) * Math.min(1, dt * 5);
      place(bus, z, 1.3); bus.roll(-moved); const go = Math.min(1, Math.abs(speed) / 5); pitch = push * 0.0032;
      bus.body.rotation.set(pitch + Math.sin(now * 11) * 0.0016 * go, 0, Math.sin(now * 7.3) * 0.004 * go); bus.body.position.y = Math.sin(now * 17) * 0.004 * go;
      brake.emissiveIntensity += ((speed < 0.4 || push < -1.2 ? 1.25 : 0.22) - brake.emissiveIntensity) * Math.min(1, dt * 9);
      return Math.abs(speed);
    },
    trim(eye) { for (const v of [...traffic, ...parked, bus]) v.root.visible = v.root.position.distanceTo(eye) < (small ? 150 : 260); },
    // Oncoming traffic comes out of the haze and goes past the visitor.
    flow(eyeZ, dt, now) { traffic.forEach((t, i) => { t.z += t.speed * dt; if (t.z > eyeZ + 16 || t.z < eyeZ - 330) t.z = eyeZ - 190 - i * 34; place(t, t.z, -1.3, true); t.roll(t.speed * dt); t.body.rotation.z = Math.sin(now * 6 + i) * 0.004; }); },
  };
}
