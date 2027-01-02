// The headset on the desk: an original design. Its glass doubles as the loading screen and the way in.
import {
  BufferGeometry, BufferAttribute, CanvasTexture, CircleGeometry, CylinderGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, SRGBColorSpace, TorusGeometry,
} from '../../vendor/three.min.js';
import { canvas, texture } from './textures.js';

const A = 1.05, B = 0.5, CURVE = 0.98, STEPS = 96, STRAP = -0.78;
// The outline seen from the front, then wrapped around the face.
function edge(t) {
  const c = Math.cos(t), s = Math.sin(t), p = 2 / 3.1;
  const x = A * Math.sign(c) * Math.abs(c) ** p; let y = B * Math.sign(s) * Math.abs(s) ** p;
  if (y < 0) y += 0.2 * Math.exp(-((x / 0.24) ** 2)) + 0.05 * (x / A) ** 2;
  return [x, y];
}
const bendX = (x) => CURVE * Math.sin(x / CURVE), bendZ = (x) => CURVE * (Math.cos(x / CURVE) - 1);

// Sweeps a profile of [scale, depth] steps around the outline.
function shell(profile, dome) {
  const pos = [], uv = [], ix = [], n = STEPS + 1;
  profile.forEach(([scale, depth]) => {
    for (let i = 0; i <= STEPS; i++) {
      const [ex, ey] = edge((i / STEPS) * Math.PI * 2), x = ex * scale, y = ey * scale;
      pos.push(bendX(x), y, bendZ(x) - depth + (dome ? 0.07 * (1 - scale ** 5) - 0.13 * (y / B) ** 2 * 0.5 : 0));
      uv.push(x / (2 * A) + 0.5, y / (2 * B) + 0.5);
    }
  });
  for (let r = 0; r < profile.length - 1; r++) for (let i = 0; i < STEPS; i++) { const a = r * n + i, b = a + 1, c = a + n, d = c + 1; ix.push(a, c, b, b, c, d); }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(ix); g.computeVertexNormals();
  return g;
}

const knit = () => canvas(256, 64, (g, w, h) => {
  g.fillStyle = '#b9bcc4'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 8) for (let x = 0; x < w; x += 8) {
    g.strokeStyle = y / 8 % 2 ? '#7d818c' : '#e6e8ee'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(x, y + 1); g.lineTo(x + 4, y + 6); g.lineTo(x + 8, y + 1); g.stroke();
  }
});

function band() {
  const pos = [], uv = [], ix = [], n = 60;
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * Math.PI, mid = Math.sin(t), w = 0.13 + 0.2 * mid ** 0.8;
    const x = 0.86 * Math.sign(Math.cos(t)) * Math.abs(Math.cos(t)) ** 0.75, z = STRAP - 1.72 * mid ** 0.9, y = -0.02 + 0.06 * mid;
    pos.push(x, y - w, z, x, y + w, z); uv.push(i / 5, 0, i / 5, 1);
    if (i < n) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); g.setIndex(ix); g.computeVertexNormals();
  return g;
}

export function createHeadset(roles) {
  const group = new Group(), W = 1024, H = 488;
  const add = (geo, mat) => { const m = new Mesh(geo, mat); m.castShadow = m.receiveShadow = true; group.add(m); return m; };
  const metal = new MeshStandardMaterial({ color: 0xc9ccd2, roughness: 0.3, metalness: 0.92 });
  const seal = new MeshStandardMaterial({ color: 0x34363c, roughness: 0.95 }), dark = new MeshStandardMaterial({ color: 0x08080a, roughness: 0.6, side: DoubleSide });

  const face = canvas(W, H, () => {}), g = face.getContext('2d'), map = texture(face);
  const glass = new MeshPhysicalMaterial({ color: 0x05060a, roughness: 0.08, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.03, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 1 });
  add(shell([[0, 0], [0.15, 0], [0.3, 0], [0.45, 0], [0.6, 0], [0.75, 0], [0.88, 0], [0.96, 0.01], [1.0, 0.04], [1.02, 0.09]], true), glass);
  add(shell([[1.015, 0.075], [1.045, 0.1], [1.06, 0.16], [1.06, 0.27], [1.04, 0.35], [0.98, 0.39]]), metal);
  add(shell([[0.985, 0.38], [0.985, 0.48], [0.96, 0.6], [0.9, 0.7], [0.82, 0.72]]), seal);
  add(shell([[0.84, 0.72], [0.8, 0.5], [0.4, 0.42], [0, 0.42]]), dark);
  for (const s of [-1, 1]) {
    const lens = new Mesh(new CircleGeometry(0.2, 32), new MeshPhysicalMaterial({ color: 0x20304a, roughness: 0.05, clearcoat: 1 })); lens.position.set(s * 0.36, 0.05, -0.5); lens.rotation.y = Math.PI + s * 0.35; group.add(lens);
    const arm = add(new CylinderGeometry(0.085, 0.11, 0.62, 16), new MeshStandardMaterial({ color: 0xe9eaee, roughness: 0.45 })); arm.rotation.x = Math.PI / 2; arm.scale.z = 1.5; arm.position.set(s * 0.875, 0, -0.72);
    if (s > 0) { const dial = add(new CylinderGeometry(0.075, 0.075, 0.07, 28), metal); dial.position.set(0.52, 0.52, -0.42); dial.rotation.z = -0.1; }
  }
  const t = texture(knit(), { repeat: [1, 1] });
  const strap = add(band(), new MeshStandardMaterial({ map: t, roughness: 0.95, side: DoubleSide }));

  let shown = null, last = -1;
  const state = { progress: 0, ready: false, glow: 0 };
  function paint(now) {
    const c = g.createLinearGradient(0, 0, W, H);
    const k = 0.5 + 0.5 * Math.sin(now * 0.5);
    c.addColorStop(0, '#070b1f'); c.addColorStop(0.35 + 0.1 * k, '#16265c'); c.addColorStop(0.7, '#5b2f6b'); c.addColorStop(1, '#a8543a');
    g.globalAlpha = 1; g.fillStyle = c; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 3; i++) {
      const x = W * (0.5 + 0.42 * Math.sin(now * (0.23 + i * 0.07) + i * 2.1)), y = H * (0.55 + 0.35 * Math.cos(now * 0.19 + i * 1.7)), r = g.createRadialGradient(x, y, 0, x, y, 300);
      r.addColorStop(0, ['#ff9d5488', '#4f7dff66', '#ff6f9166'][i]); r.addColorStop(1, '#0000'); g.fillStyle = r; g.fillRect(0, 0, W, H);
    }
    // Keep the picture inside the glass.
    g.textAlign = 'center'; g.fillStyle = '#fff3dc'; g.font = '700 150px Barlow, sans-serif'; g.fillText('SOLOMON WILSON', W / 2, 252, 800);
    if (!state.ready) { g.fillStyle = '#ffffff30'; g.beginPath(); g.roundRect(W / 2 - 230, 300, 460, 12, 6); g.fill(); g.fillStyle = '#ffd08a'; g.beginPath(); g.roundRect(W / 2 - 230, 300, Math.max(12, 460 * state.progress), 12, 6); g.fill(); return; }
    const role = roles[Math.floor(now / 3.2) % roles.length], a = now / 3.2 % 1; g.globalAlpha = Math.min(1, a * 6, (1 - a) * 6);
    g.fillStyle = '#ffd9a4'; g.font = '500 56px Barlow, sans-serif'; g.fillText(role, W / 2, 326, 640); g.globalAlpha = 1;
  }
  return {
    group, state,
    // 0 is the strap at full size, 1 is folded flat against the visor.
    fold(k) { strap.scale.z = 1 - 0.9 * k; strap.position.z = STRAP * (1 - strap.scale.z); },
    update(now, force) {
      if (!force && now - last < 1 / 20) return; last = now; paint(now);
      if (state.glow > 0) { g.globalAlpha = state.glow; g.fillStyle = '#ffd7a3'; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
      glass.emissiveIntensity = 0.85 + state.glow * 2.4; map.needsUpdate = true;
    },
  };
}

export function stand(grain) {
  const map = grain.clone(); map.repeat.set(0.45, 0.45); map.offset.set(0.2, 0.3); // a darker cut of the desk's own wood
  const g = new Group(), wood = new MeshPhysicalMaterial({ color: 0x8f7c58, map, roughness: 0.5, clearcoat: 0.4, clearcoatRoughness: 0.3 }), brass = new MeshStandardMaterial({ color: 0xb98a45, roughness: 0.35, metalness: 0.9 });
  const add = (geo, m, x, y, z) => { const o = new Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  add(new CylinderGeometry(0.95, 1.02, 0.16, 56), wood, 0, 0.08, 0); add(new CylinderGeometry(0.07, 0.09, 1.6, 20), brass, 0, 0.9, -0.1);
  const cradle = add(new TorusGeometry(0.62, 0.07, 12, 40, Math.PI), wood, 0, 1.55, -0.1); cradle.rotation.x = Math.PI / 2; cradle.rotation.z = Math.PI; cradle.scale.set(1, 1.1, 1.8);
  return g;
}
