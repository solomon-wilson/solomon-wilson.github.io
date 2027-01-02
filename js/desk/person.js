// The person who puts the headset on. The model is built from Microsoft's Rocketbox avatars (MIT licence); see README.md.
import {
  Bone, BufferAttribute, BufferGeometry, Color, DataTexture, Group, LinearFilter, LinearMipmapLinearFilter, Matrix4, MeshPhysicalMaterial, MeshStandardMaterial, Quaternion, RepeatWrapping, ShaderChunk,
  Skeleton, SkinnedMesh, SRGBColorSpace, TextureLoader, Vector2, Vector3,
} from '../../vendor/three.min.js';

const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
const folder = new URL('../../models/', import.meta.url);

async function load() {
  const res = await fetch(new URL('person.bin', folder));
  if (!res.ok) throw new Error(`person model: ${res.status}`);
  let buf = await res.arrayBuffer();
  const zipped = new DataView(buf).getUint16(0) === 0x1f8b;       // some servers unzip it on the way
  if (zipped) buf = await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const size = new DataView(buf).getUint32(0, true);
  return { head: JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, size))), buf, start: 4 + size };
}

// The turn that carries one pair of directions (a, roughly b) onto another.
const basis = (a, b) => { const x = a.clone().normalize(), z = x.clone().cross(b).normalize(); return new Matrix4().makeBasis(x, z.clone().cross(x), z); };
const turn = (a0, b0, a1, b1) => new Quaternion().setFromRotationMatrix(basis(a1, b1).multiply(basis(a0, b0).transpose()));

// Skin lets a little red light round into the shadows.
function soften(material) {
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <lights_physical_pars_fragment>', ShaderChunk.lights_physical_pars_fragment.replace('BRDF_Lambert( material.diffuseContribution );\n\n\t#endif\n\n\treflectedLight.directDiffuse += irradiance',
      'BRDF_Lambert( material.diffuseContribution );\n\n\t#endif\n\n\tvec3 wrap = vec3( 0.34, 0.16, 0.1 ); irradiance = directLight.color * saturate( ( dot( geometryNormal, directLight.direction ) + wrap ) / ( 1.0 + wrap ) );\n\treflectedLight.directDiffuse += irradiance'));
  };
  return material;
}

// A fine weave, too small for the photographs to hold. It fades out before it could shimmer.
function weave(material) {
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      vec2 thread = vMapUv * 3900.0; float fine = clamp( 1.7 - 0.55 * max( length( dFdx( thread ) ), length( dFdy( thread ) ) ), 0.0, 1.0 );
      diffuseColor.rgb *= 1.0 + 0.2 * fine * sin( thread.x + thread.y ) * ( 0.6 + 0.4 * sin( thread.x - thread.y ) );`);
  };
  return material;
}

// Short, tight curls: a tile of little domes whose height is stored as opacity.
function curls() {
  const size = 128, data = new Uint8Array(size * size * 4).fill(255), height = new Float32Array(size * size); let seed = 11; const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let n = 0; n < 520; n++) {
    const cx = random() * size, cy = random() * size, r = 2.2 + random() * 2.6, top = 0.55 + random() * 0.45;
    for (let y = -5; y <= 5; y++) for (let x = -5; x <= 5; x++) { const i = ((Math.floor(cy) + y + size) % size) * size + (Math.floor(cx) + x + size) % size; height[i] = Math.max(height[i], top * (1 - (x * x + y * y) / (r * r))); }
  }
  height.forEach((h, i) => { data[i * 4 + 3] = h * 255; });
  const t = new DataTexture(data, size, size); t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(13, 9); t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
const LAYERS = 9, LENGTH = 0.085;
// Copies the scalp outwards, layer by layer; each layer keeps only the curls tall enough to reach it.
function grow(geo) {
  const n = geo.attributes.position.count, out = new BufferGeometry(), colour = new Float32Array(n * LAYERS * 4), index = new Uint16Array(geo.index.count * LAYERS);
  for (const [name, a] of Object.entries(geo.attributes)) { const all = new a.array.constructor(a.array.length * LAYERS); for (let l = 0; l < LAYERS; l++) all.set(a.array, l * a.array.length); out.setAttribute(name, new BufferAttribute(all, a.itemSize, a.normalized)); }
  const p = out.attributes.position, normal = geo.attributes.normal;
  for (let l = 0; l < LAYERS; l++) {
    const k = (l + 0.5) / LAYERS, tone = 0.35 + 0.65 * k;
    for (let i = 0; i < n; i++) {
      const j = l * n + i, thick = normal.getW(i), far = k * LENGTH * (0.35 + 0.65 * thick);      // shorter and sparser towards the hairline
      p.setXYZ(j, p.getX(j) + normal.getX(i) * far, p.getY(j) + normal.getY(i) * far, p.getZ(j) + normal.getZ(i) * far); colour.set([tone, tone, tone, 0.5 / (0.16 + 0.7 * k + 0.75 * (1 - thick))], j * 4);
    }
    for (let i = 0; i < geo.index.count; i++) index[l * geo.index.count + i] = geo.index.array[i] + l * n;
  }
  out.setAttribute('color', new BufferAttribute(colour, 4)); out.setIndex(new BufferAttribute(index, 1)); return out;
}

export async function createPerson() {
  const loader = new TextureLoader();
  const image = (name) => loader.loadAsync(new URL(`${name}.webp`, folder).href).then((t) => { if (!name.includes('-')) t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t; });
  const [{ head, buf, start }, suit, suitN, suitR, face, faceN, faceR, hands, handsN, eyes] = await Promise.all([load(), ...['suit', 'suit-normal', 'suit-rough', 'head', 'head-normal', 'head-rough', 'hands', 'hands-normal', 'eyes'].map(image)]);
  const bump = (v) => new Vector2(v, v);
  const looks = {
    suit: weave(new MeshPhysicalMaterial({ map: suit, normalMap: suitN, normalScale: bump(1.25), roughnessMap: suitR, roughness: 1, sheen: 0.35, sheenColor: new Color(0x8fa4d8), sheenRoughness: 0.55 })),
    head: soften(new MeshStandardMaterial({ map: face, normalMap: faceN, normalScale: bump(1), roughnessMap: faceR, roughness: 1 })),
    hands: soften(new MeshStandardMaterial({ map: hands, normalMap: handsN, normalScale: bump(1.3), roughness: 0.56 })),
    eyes: new MeshPhysicalMaterial({ map: eyes, color: 0xa89c94, roughness: 0.6, envMapIntensity: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.12 }),
    hair: new MeshStandardMaterial({ map: curls(), color: 0x1a1410, roughness: 0.95, vertexColors: true, alphaTest: 0.5 }),
  };

  // Bones start unrotated, so a bone's turn can be worked out directly in the model's own axes.
  const at = head.bones.map((b) => V(...b.head)), bones = head.bones.map((b) => { const o = new Bone(); o.name = b.name; return o; });
  const group = new Group(), index = Object.fromEntries(head.bones.map((b, i) => [b.name, i]));
  head.bones.forEach((b, i) => { bones[i].position.copy(at[i]); if (b.parent < 0) group.add(bones[i]); else { bones[i].position.sub(at[b.parent]); bones[b.parent].add(bones[i]); } });
  group.updateMatrixWorld(true);
  const skeleton = new Skeleton(bones);
  const span = head.hi - head.lo;
  for (const g of head.groups) {
    const geo = new BufferGeometry(), take = (Type, offset, n) => new Type(buf, start + offset, n);
    const packed = take(Uint16Array, g.p, g.verts * 4), p = new Float32Array(g.verts * 3);
    for (let i = 0; i < g.verts; i++) for (let k = 0; k < 3; k++) p[i * 3 + k] = head.lo + (packed[i * 4 + k] / 65535) * span;
    geo.setAttribute('position', new BufferAttribute(p, 3));
    geo.setAttribute('normal', new BufferAttribute(take(Int8Array, g.n, g.verts * 4), 4, true));
    geo.setAttribute('uv', new BufferAttribute(take(Uint16Array, g.u, g.verts * 2), 2, true));
    geo.setAttribute('skinIndex', new BufferAttribute(take(Uint8Array, g.i, g.verts * 4), 4));
    geo.setAttribute('skinWeight', new BufferAttribute(take(Uint8Array, g.w, g.verts * 4), 4, true));
    geo.setIndex(new BufferAttribute(take(Uint16Array, g.x, g.index), 1));
    const m = new SkinnedMesh(g.name === 'hair' ? grow(geo) : geo, looks[g.name]);
    m.castShadow = g.name !== 'eyes' && g.name !== 'hair'; m.receiveShadow = true; m.frustumCulled = false; m.bind(skeleton); group.add(m);
  }

  const bone = (name) => bones[index[name]], home = (name) => at[index[name]];
  const world = new Map();   // each bone's turn in model space
  const turnOf = (b) => { let q = world.get(b); if (!q) { q = b.quaternion.clone(); if (b.parent.isBone) q.premultiply(turnOf(b.parent)); world.set(b, q); } return q; };
  const setTurn = (b, q) => { b.quaternion.copy(b.parent.isBone ? turnOf(b.parent).clone().invert().multiply(q) : q); world.clear(); };
  const placeOf = (b) => { const p = b.position.clone(); let o = b.parent; while (o.isBone) { p.applyQuaternion(o.quaternion).add(o.position); o = o.parent; } return p; };

  const forward = V(0, 0, 1);
  const arms = Object.fromEntries([['L', 1], ['R', -1]].map(([s, side]) => {
    const [shoulder, elbow, wrist] = ['upperarm', 'forearm', 'hand'].map((n) => home(`${n}.${s}`));
    const fingers = home(`finger2-0.${s}`).clone().sub(wrist).normalize();
    const across = home(`finger1-0.${s}`).clone().sub(home(`finger4-0.${s}`)).normalize();      // from the little finger towards the thumb
    const palm = fingers.clone().cross(across).multiplyScalar(side).normalize(); across.crossVectors(palm, fingers).multiplyScalar(side);
    // Each joint bends about its own axis, towards the palm; the thumb bends across it.
    const pad = across.clone().multiplyScalar(-1).addScaledVector(palm, 0.35).normalize();
    const joints = [0, 1, 2, 3, 4].map((f) => [0, 1, 2].map((j) => {
      const k = Math.min(j, 1), along = home(`finger${f}-${k + 1}.${s}`).clone().sub(home(`finger${f}-${k}.${s}`));
      return { bone: bone(`finger${f}-${j}.${s}`), axis: along.cross(f ? palm : pad).normalize() };
    }));
    const sides = [across.clone().cross(palm).normalize(), fingers.clone().cross(across).normalize()];   // the thumb swings under the palm; fingers fan out
    return [s, { side, upper: elbow.clone().sub(shoulder), lower: wrist.clone().sub(elbow), fingers, palm, joints, sides }];
  }));

  return {
    group, bone, home, arms,
    turnBy(name, x, y = 0, z = 0) { bone(name).rotation.set(x, y, z); world.clear(); },
    shift(name, x, y, z) { const h = home(name), up = bone(name).parent.isBone ? home(bone(name).parent.name) : V(); bone(name).position.set(h.x - up.x + x, h.y - up.y + y, h.z - up.z + z); world.clear(); },
    placeOf: (name) => placeOf(bone(name)),
    // Two-bone reach in model space: wrist to `target`, elbow toward `hint`, hand pointing along `fingers` with the palm facing `palm`.
    reach(s, target, hint, fingers, palm) {
      const arm = arms[s], b = (n) => bone(`${n}.${s}`), from = placeOf(b('upperarm'));
      const a = arm.upper.length(), c = arm.lower.length(), way = target.clone().sub(from), d = Math.min(way.length(), (a + c) * 0.995); way.normalize();
      const along = (a * a - c * c + d * d) / (2 * d), out = Math.sqrt(Math.max(0, a * a - along * along));
      const bend = hint.clone().sub(way.clone().multiplyScalar(hint.dot(way))).normalize();
      const elbow = way.clone().multiplyScalar(along).addScaledVector(bend, out), lower = way.clone().multiplyScalar(d).sub(elbow);
      const hinge = elbow.clone().cross(lower).normalize(), hinge0 = arm.upper.clone().cross(forward).normalize();
      setTurn(b('upperarm'), turn(arm.upper, hinge0, elbow, hinge));
      const low = turn(arm.lower, arm.lower.clone().cross(forward).normalize(), lower, hinge); setTurn(b('forearm'), low);
      const hand = turn(arm.fingers, arm.palm, fingers, palm);
      // Share the wrist's twist along the forearm, as a real arm does.
      const rel = low.clone().invert().multiply(hand), axis = arm.lower.clone().normalize(), k = V(rel.x, rel.y, rel.z).dot(axis);
      const twist = new Quaternion(axis.x * k, axis.y * k, axis.z * k, rel.w).normalize(); if (twist.w < 0) twist.set(-twist.x, -twist.y, -twist.z, -twist.w);
      setTurn(b('twist'), low.clone().multiply(new Quaternion().slerp(twist, 0.6)));
      setTurn(b('hand'), hand);
    },
    // `shape` has five rows, thumb first: how far the finger swings sideways, then the bend of its three joints.
    hand(s, shape) {
      const { joints, sides } = arms[s], swing = new Quaternion();
      joints.forEach((three, f) => three.forEach(({ bone: b, axis }, j) => {
        b.quaternion.setFromAxisAngle(axis, shape[f][j + 1]);
        if (!j) b.quaternion.premultiply(swing.setFromAxisAngle(sides[Math.min(f, 1)], shape[f][0]));
      }));
      world.clear();
    },
  };
}
