// Small animated drawings for the project cards.
import { random } from './textures.js';

// Line drawings for the projects. They are illustrations, not real data.
export const art = {
  route(g, w, h, t, AMBER, BACK, DIM) {
    const stops = [[0, .75], [.16, .5], [.34, .62], [.5, .25], [.68, .42], [.84, .2], [1, .4]].map(([x, y]) => [x * w, y * h]);
    g.setLineDash([4, 12]); g.beginPath(); stops.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); g.setLineDash([]);
    for (const [x, y] of stops) { g.beginPath(); g.arc(x, y, 9, 0, 7); g.fillStyle = BACK; g.fill(); g.stroke(); }
    const p = (t * 0.09 % 1) * (stops.length - 1), i = Math.floor(p), f = p - i, a = stops[i], b = stops[i + 1];
    const x = a[0] + (b[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * f - 24;
    g.fillStyle = AMBER; g.beginPath(); g.roundRect(x - 40, y - 22, 80, 36, 6); g.fill();
    g.fillStyle = BACK; for (let k = 0; k < 4; k++) g.fillRect(x - 33 + k * 17, y - 15, 13, 13);
    g.beginPath(); g.arc(x - 22, y + 15, 7, 0, 7); g.arc(x + 22, y + 15, 7, 0, 7); g.fill(); g.stroke();
  },
  candles(g, w, h, t, AMBER, BACK, DIM) {
    const r = random(4); let v = 0.62;
    const n = 26, show = Math.min(n, t * 9);
    for (let i = 0; i < show; i++) {
      const o = v; v = Math.min(0.88, Math.max(0.12, v + (r() - 0.52) * 0.24));
      const x = (i + 0.5) * (w / n), top = Math.min(o, v) * h, len = Math.max(5, Math.abs(o - v) * h);
      g.beginPath(); g.moveTo(x, top - r() * 26); g.lineTo(x, top + len + r() * 26); g.stroke();
      g.fillStyle = v < o ? AMBER : BACK; g.fillRect(x - 9, top, 18, len); g.strokeRect(x - 9, top, 18, len);
    }
  },
  scatter(g, w, h, t, AMBER, BACK, DIM) {
    const r = random(12);
    for (let i = 0; i < Math.min(110, t * 70); i++) {
      const leaves = r() > 0.62, a = r() * 7, d = r() ** 0.7;
      const x = w * ((leaves ? 0.72 : 0.3) + Math.cos(a) * d * 0.23), y = h * ((leaves ? 0.35 : 0.6) + Math.sin(a) * d * 0.36);
      g.beginPath();
      if (leaves) { g.moveTo(x - 7, y - 7); g.lineTo(x + 7, y + 7); g.moveTo(x + 7, y - 7); g.lineTo(x - 7, y + 7); } else g.arc(x, y, 6, 0, 7);
      g.stroke();
    }
    if (t > 1.6) { g.setLineDash([12, 10]); g.beginPath(); g.moveTo(w * 0.42, 0); g.lineTo(w * 0.62, h); g.stroke(); g.setLineDash([]); }
  },
  chat(g, w, h, t, AMBER, BACK, DIM) {
    [[0, 0, .5], [.44, .36, .56], [0, .72, .36]].forEach(([x, y, bw], i) => {
      if (t < i * 0.7) return;
      g.beginPath(); g.roundRect(x * w, y * h, bw * w, h * 0.26, 14); g.stroke();
      const lines = Math.min(bw * w - 48, (t - i * 0.7) * 520);
      g.fillStyle = i === 1 ? AMBER : DIM; g.fillRect(x * w + 24, y * h + h * 0.08, lines, 7); g.fillRect(x * w + 24, y * h + h * 0.15, lines * 0.62, 7);
    });
  },
};
