// Every surface is painted on a canvas at load time, so there are no texture files to download.
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from '../../vendor/three.min.js';

export function canvas(w, h, paint) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  paint(c.getContext('2d'), w, h);
  return c;
}

export function texture(source, { repeat, colour = true } = {}) {
  const t = new CanvasTexture(source);
  if (colour) t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}

// Small seeded random generator: the scene looks the same on every visit.
export function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function wrap(g, text, width) {
  const lines = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (line && g.measureText(next).width > width) { lines.push(line); line = word; } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

// Gara: the indigo tie-dye cloth made in Sierra Leone. Rings and dots are where the cloth resisted the dye.
export const gara = () => canvas(512, 1024, (g, w, h) => {
  const r = random(23);
  g.fillStyle = '#25407f'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 120; i++) {
    g.globalAlpha = 0.12; g.fillStyle = r() > 0.5 ? '#0e1c47' : '#4f79bd';
    g.beginPath(); g.ellipse(r() * w, r() * h, 20 + r() * 70, 14 + r() * 50, r() * 3, 0, 7); g.fill();
  }
  g.globalAlpha = 0.85; g.strokeStyle = '#c9dcf2'; g.fillStyle = '#c9dcf2';
  for (let row = 0; row < 8; row++) for (let col = 0; col < 4; col++) {
    const x = (col + (row % 2) / 2 + 0.25) * 128, y = (row + 0.5) * 128;
    for (let ring = 1; ring < 4; ring++) for (let a = 0; a < 6.28; a += 0.36 / ring + 0.06) {
      if (r() < 0.2) continue;
      const d = ring * 14 + r() * 4;
      g.globalAlpha = 0.35 + r() * 0.5;
      g.beginPath(); g.ellipse(x + Math.cos(a) * d, y + Math.sin(a) * d, 3.6, 1.8, a, 0, 7); g.fill();
    }
  }
});

export const softShadow = () => canvas(128, 128, (g) => {
  const grad = g.createRadialGradient(64, 64, 8, 64, 64, 64);
  grad.addColorStop(0, '#000000c0'); grad.addColorStop(0.55, '#00000060'); grad.addColorStop(1, '#0000');
  g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
});
