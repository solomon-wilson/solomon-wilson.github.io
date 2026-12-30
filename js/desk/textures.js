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

export const wood = (base, dark, seed = 1, planks = 4) => canvas(1024, 1024, (g, w, h) => {
  const r = random(seed);
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  const ph = h / planks;
  for (let p = 0; p < planks; p++) {
    g.save();
    g.beginPath(); g.rect(0, p * ph, w, ph); g.clip();
    g.globalAlpha = r() * 0.22; g.fillStyle = dark; g.fillRect(0, p * ph, w, ph);
    g.strokeStyle = dark;
    const knot = r() * w, ky = (p + 0.3 + r() * 0.4) * ph;
    for (let i = 0; i < 90; i++) {
      const y0 = p * ph + r() * ph;
      g.globalAlpha = 0.05 + r() * 0.2; g.lineWidth = 0.5 + r() * 2.4;
      g.beginPath();
      for (let x = 0; x <= w; x += 32) {
        const d = Math.exp(-(((x - knot) / 90) ** 2)) * 26 * Math.sign(y0 - ky || 1);
        const y = y0 + Math.sin(x * 0.006 + p * 2 + y0 * 0.02) * 5 + d;
        x ? g.lineTo(x, y) : g.moveTo(x, y);
      }
      g.stroke();
    }
    g.globalAlpha = 0.7; g.fillStyle = '#0c0603'; g.fillRect(0, p * ph, w, 2.5);
    g.restore();
  }
});

export const plaster = (base) => canvas(512, 512, (g, w, h) => {
  const r = random(9);
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) {
    const x = r() * w, y = r() * h, s = 20 + r() * 80;
    const grad = g.createRadialGradient(x, y, 0, x, y, s);
    grad.addColorStop(0, r() > 0.5 ? '#ffffff0a' : '#0000000d'); grad.addColorStop(1, '#0000');
    g.fillStyle = grad; g.fillRect(x - s, y - s, s * 2, s * 2);
  }
  for (let i = 0; i < 9000; i++) { g.fillStyle = r() > 0.5 ? '#ffffff0c' : '#0000000f'; g.fillRect(r() * w, r() * h, 2, 2); }
});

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

export const cork = () => canvas(1024, 704, (g, w, h) => {
  const r = random(5);
  g.fillStyle = '#a8763f'; g.fillRect(0, 0, w, h);
  const tones = ['#7d5227', '#c89455', '#8f6232', '#d8a96a', '#5f3c1b'];
  for (let i = 0; i < 15000; i++) {
    g.globalAlpha = 0.25 + r() * 0.4; g.fillStyle = tones[(r() * 5) | 0];
    g.beginPath(); g.ellipse(r() * w, r() * h, 1 + r() * 4, 1 + r() * 2.4, r() * 3, 0, 7); g.fill();
  }
});

export const paperTexture = (g, w, h, base = '#f3ead6') => {
  const r = random(w + h);
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 2200; i++) { g.fillStyle = r() > 0.5 ? '#ffffff30' : '#7a5a3010'; g.fillRect(r() * w, r() * h, 3, 2); }
};

export const softShadow = () => canvas(128, 128, (g) => {
  const grad = g.createRadialGradient(64, 64, 8, 64, 64, 64);
  grad.addColorStop(0, '#000000c0'); grad.addColorStop(0.55, '#00000060'); grad.addColorStop(1, '#0000');
  g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
});
