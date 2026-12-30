// The person who puts the headset on. The model is built from MakeHuman's public-domain (CC0) data; see README.md.
import {
  Bone, BufferAttribute, BufferGeometry, Group, Matrix4, MeshStandardMaterial, Quaternion, Skeleton, SkinnedMesh, SRGBColorSpace, TextureLoader, Vector3,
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

export async function createPerson() {
  const loader = new TextureLoader();
  const image = (name) => loader.loadAsync(new URL(`${name}.webp`, folder).href).then((t) => { t.colorSpace = SRGBColorSpace; t.anisotropy = 4; return t; });
  const [{ head, buf, start }, skin, suit, shoes, eyes, brows] = await Promise.all([load(), ...['skin', 'suit', 'shoes', 'eyes', 'brows'].map(image)]);
  const looks = {
    skin: { map: skin, roughness: 0.52 }, suit: { map: suit, color: 0xb9c4e6, roughness: 0.82 }, shoes: { map: shoes, roughness: 0.5 },
    eyes: { map: eyes, roughness: 0.15 }, brows: { map: brows, roughness: 0.9, transparent: true, alphaTest: 0.25 },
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
    const m = new SkinnedMesh(geo, new MeshStandardMaterial(looks[g.name]));
    m.castShadow = g.name === 'suit' || g.name === 'skin'; m.receiveShadow = true; m.frustumCulled = false; m.bind(skeleton); group.add(m);
  }

  const bone = (name) => bones[index[name]], home = (name) => at[index[name]];
  const world = new Map();   // each bone's turn in model space
  const turnOf = (b) => { let q = world.get(b); if (!q) { q = b.quaternion.clone(); if (b.parent.isBone) q.premultiply(turnOf(b.parent)); world.set(b, q); } return q; };
  const setTurn = (b, q) => { b.quaternion.copy(b.parent.isBone ? turnOf(b.parent).clone().invert().multiply(q) : q); world.clear(); };
  const placeOf = (b) => { const p = b.position.clone(); let o = b.parent; while (o.isBone) { p.applyQuaternion(o.quaternion).add(o.position); o = o.parent; } return p; };

  const forward = V(0, 0, 1);
  const arms = Object.fromEntries([['L', 1], ['R', -1]].map(([s, side]) => {
    const [shoulder, elbow, wrist] = ['upperarm01', 'lowerarm01', 'wrist'].map((n) => home(`${n}.${s}`));
    const fingers = home(`finger3-1.${s}`).clone().sub(wrist).normalize();
    const across = home(`finger2-1.${s}`).clone().sub(home(`finger5-1.${s}`));
    const palm = fingers.clone().cross(across).multiplyScalar(-side).normalize();
    return [s, { side, upper: elbow.clone().sub(shoulder), lower: wrist.clone().sub(elbow), fingers, palm }];
  }));

  return {
    group, bone, home, arms,
    turnBy(name, x, y = 0, z = 0) { bone(name).rotation.set(x, y, z); world.clear(); },
    placeOf: (name) => placeOf(bone(name)),
    // Two-bone reach in model space: wrist to `target`, elbow toward `hint`, hand pointing along `fingers` with the palm facing `palm`.
    reach(s, target, hint, fingers, palm) {
      const arm = arms[s], b = (n) => bone(`${n}.${s}`), from = placeOf(b('upperarm01'));
      const a = arm.upper.length(), c = arm.lower.length(), way = target.clone().sub(from), d = Math.min(way.length(), (a + c) * 0.995); way.normalize();
      const along = (a * a - c * c + d * d) / (2 * d), out = Math.sqrt(Math.max(0, a * a - along * along));
      const bend = hint.clone().sub(way.clone().multiplyScalar(hint.dot(way))).normalize();
      const elbow = way.clone().multiplyScalar(along).addScaledVector(bend, out), lower = way.clone().multiplyScalar(d).sub(elbow);
      const hinge = elbow.clone().cross(lower).normalize(), hinge0 = arm.upper.clone().cross(forward).normalize();
      setTurn(b('upperarm01'), turn(arm.upper, hinge0, elbow, hinge));
      const low = turn(arm.lower, arm.lower.clone().cross(forward).normalize(), lower, hinge); setTurn(b('lowerarm01'), low);
      const hand = turn(arm.fingers, arm.palm, fingers, palm);
      // Share the wrist's twist along the forearm, as a real arm does.
      const rel = low.clone().invert().multiply(hand), axis = arm.lower.clone().normalize(), k = V(rel.x, rel.y, rel.z).dot(axis);
      const twist = new Quaternion(axis.x * k, axis.y * k, axis.z * k, rel.w).normalize(); if (twist.w < 0) twist.set(-twist.x, -twist.y, -twist.z, -twist.w);
      setTurn(b('lowerarm02'), low.clone().multiply(new Quaternion().slerp(twist, 0.6)));
      setTurn(b('wrist'), hand);
    },
    // 0 is a flat hand, 1 a closed one.
    grip(s, amount, thumb = amount) {
      const arm = arms[s];
      for (let f = 2; f <= 5; f++) for (let j = 1; j <= 3; j++) {
        const o = bone(`finger${f}-${j}.${s}`), next = j < 3 ? home(`finger${f}-${j + 1}.${s}`).clone().sub(home(`finger${f}-${j}.${s}`)) : arm.fingers;
        o.quaternion.setFromAxisAngle(next.clone().cross(arm.palm).normalize(), amount * [1.0, 1.25, 0.8][j - 1]);
      }
      for (let j = 1; j <= 3; j++) bone(`finger1-${j}.${s}`).quaternion.setFromAxisAngle(arm.fingers.clone().cross(arm.palm).normalize(), thumb * [0.25, 0.35, 0.4][j - 1]);
      world.clear();
    },
  };
}
