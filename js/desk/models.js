// Loads the small packed models made by tools/scene, and gives their surfaces soft contact shadows worked out in advance.
import { BufferAttribute, BufferGeometry, TextureLoader, SRGBColorSpace, RepeatWrapping } from '../../vendor/three.min.js';

export const folder = new URL('../../models/', import.meta.url);

export async function unpack(name) {
  const res = await fetch(new URL(name, folder));
  if (!res.ok) throw new Error(`${name}: ${res.status}`);
  let buf = await res.arrayBuffer();
  if (new DataView(buf).getUint16(0) === 0x1f8b) buf = await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();   // some servers unzip it on the way
  const size = new DataView(buf).getUint32(0, true);
  return { head: JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, size))), buf, start: 4 + size };
}

const running = (a) => { for (let i = 1; i < a.length; i++) a[i] += a[i - 1]; return a; };

// Returns { part name: { geometry, mat, at } }. Positions and indexes are stored as differences, which compress well.
export async function loadModel(name) {
  const { head, buf, start } = await unpack(name), parts = {};
  for (const h of head) {
    const n = h.count, g = new BufferGeometry(), pos = new Float32Array(n * 3), normal = new Int8Array(n * 4), open = new Uint8Array(n), packed = new Int8Array(buf, start + h.n, n * 4);
    for (let k = 0; k < 3; k++) { const q = running(new Uint16Array(buf.slice(start + h.p + k * n * 2, start + h.p + (k + 1) * n * 2))); for (let i = 0; i < n; i++) pos[i * 3 + k] = h.lo[k] + (q[i] / 65535) * h.size[k]; }
    for (let k = 0; k < 3; k++) for (let i = 0; i < n; i++) normal[i * 4 + k] = packed[k * n + i];
    for (let i = 0; i < n; i++) open[i] = packed[3 * n + i] * 2;      // how open the spot is to the sky
    g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('normal', new BufferAttribute(normal, 4, true)); g.setAttribute('openness', new BufferAttribute(open, 1, true));
    if (h.u !== undefined) { const u = new Int16Array(buf, start + h.u, n * 2), uv = new Float32Array(n * 2); for (let i = 0; i < n; i++) { uv[i * 2] = u[i] / 1024; uv[i * 2 + 1] = u[n + i] / 1024; } g.setAttribute('uv', new BufferAttribute(uv, 2)); }
    const count = h.tris * 3, steps = h.wide ? new Int32Array(buf, start + h.i, count) : new Int16Array(buf, start + h.i, count), index = n > 65535 ? new Uint32Array(count) : new Uint16Array(count);
    let at = 0; for (let i = 0; i < count; i++) index[i] = at += steps[i];
    g.setIndex(new BufferAttribute(index, 1)); parts[h.name] = { geometry: g, mat: h.mat, at: h.at };
  }
  return parts;
}

const loader = new TextureLoader();
export const picture = (name, { colour = true, repeat = false } = {}) => loader.loadAsync(new URL(name, folder).href).then((t) => {
  if (colour) t.colorSpace = SRGBColorSpace; if (repeat) t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 8; return t;
});

// Darkens a material where the model says light cannot reach. `paint` may add code that changes the colour; it can use vAt, the point on the model.
export function shaded(material, { paint = '', head = '', move = '', uniforms = {}, key = '' } = {}) {
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute float openness; varying float vOpen; varying vec3 vAt; ${move && 'uniform float time;'}`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvOpen = openness; vAt = position;').replace('#include <begin_vertex>', `#include <begin_vertex>\n${move}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vOpen; varying vec3 vAt;\n${head}`).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${paint}`)
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n{ float o = vOpen; reflectedLight.indirectDiffuse *= o; reflectedLight.indirectSpecular *= smoothstep(0., .75, o) * .8 + .2 * o; reflectedLight.directDiffuse *= .35 + .65 * o; }');
  };
  material.customProgramCacheKey = () => `shaded:${key}${paint.length}:${move.length}`; return material;
}
