// The desk computer. Text comes from index.html; this file only lays it out on a canvas.
import { Mesh, PlaneGeometry, ShaderMaterial } from '../../vendor/three.min.js';
import { canvas, random, texture, wrap } from './textures.js';

const W = 1024, H = 768, M = 58;
const AMBER = '#ffb347', DIM = '#a8682a', FAINT = '#4d2e12';
const font = (px, weight = 400) => `${weight} ${px}px Plex, monospace`;

// Line drawings for the projects. They are illustrations, not real data.
const art = {
  route(g, w, h, t) {
    const stops = [[0, .75], [.16, .5], [.34, .62], [.5, .25], [.68, .42], [.84, .2], [1, .4]].map(([x, y]) => [x * w, y * h]);
    g.setLineDash([4, 12]); g.beginPath(); stops.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); g.setLineDash([]);
    for (const [x, y] of stops) { g.beginPath(); g.arc(x, y, 9, 0, 7); g.fillStyle = '#140a04'; g.fill(); g.stroke(); }
    const p = (t * 0.09 % 1) * (stops.length - 1), i = Math.floor(p), f = p - i, a = stops[i], b = stops[i + 1];
    const x = a[0] + (b[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * f - 24;
    g.fillStyle = AMBER; g.beginPath(); g.roundRect(x - 40, y - 22, 80, 36, 6); g.fill();
    g.fillStyle = '#140a04'; for (let k = 0; k < 4; k++) g.fillRect(x - 33 + k * 17, y - 15, 13, 13);
    g.beginPath(); g.arc(x - 22, y + 15, 7, 0, 7); g.arc(x + 22, y + 15, 7, 0, 7); g.fill(); g.stroke();
  },
  candles(g, w, h, t) {
    const r = random(4); let v = 0.62;
    const n = 26, show = Math.min(n, t * 9);
    for (let i = 0; i < show; i++) {
      const o = v; v = Math.min(0.88, Math.max(0.12, v + (r() - 0.52) * 0.24));
      const x = (i + 0.5) * (w / n), top = Math.min(o, v) * h, len = Math.max(5, Math.abs(o - v) * h);
      g.beginPath(); g.moveTo(x, top - r() * 26); g.lineTo(x, top + len + r() * 26); g.stroke();
      g.fillStyle = v < o ? AMBER : '#140a04'; g.fillRect(x - 9, top, 18, len); g.strokeRect(x - 9, top, 18, len);
    }
  },
  scatter(g, w, h, t) {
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
  chat(g, w, h, t) {
    [[0, 0, .5], [.44, .36, .56], [0, .72, .36]].forEach(([x, y, bw], i) => {
      if (t < i * 0.7) return;
      g.beginPath(); g.roundRect(x * w, y * h, bw * w, h * 0.26, 14); g.stroke();
      const lines = Math.min(bw * w - 48, (t - i * 0.7) * 520);
      g.fillStyle = i === 1 ? AMBER : DIM; g.fillRect(x * w + 24, y * h + h * 0.08, lines, 7); g.fillRect(x * w + 24, y * h + h * 0.15, lines * 0.62, 7);
    });
  },
};

export function createScreen(width, height, roles) {
  const c = canvas(W, H, () => {}), g = c.getContext('2d'), map = texture(c);
  const uniforms = { map: { value: map }, time: { value: 0 }, glow: { value: 1 } };
  const geo = new PlaneGeometry(width, height, 28, 22), pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) / (width / 2), y = pos.getY(i) / (height / 2);
    pos.setZ(i, 0.13 * (1 - (x * x + y * y) / 2));
  }
  const mesh = new Mesh(geo, new ShaderMaterial({
    uniforms,
    vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `
      uniform sampler2D map; uniform float time, glow; varying vec2 v;
      void main(){
        vec2 p=v*2.-1.;
        vec3 c=texture2D(map,v).rgb;
        c+=texture2D(map,v+vec2(.0016,0.)).rgb*.28;
        c*=.9+.1*sin(v.y*768.*1.6);
        c*=1.+.05*smoothstep(.1,.0,abs(fract(v.y+time*.11)-.5));
        float edge=smoothstep(1.02,.9,pow(pow(abs(p.x),7.)+pow(abs(p.y),7.),1./7.));
        c=(c*1.35+vec3(.03,.014,.004))*edge*(1.-.28*dot(p,p)*.5)*glow;
        c+=vec3(.10,.12,.15)*smoothstep(.5,.0,length(p-vec2(-.62,.68)))*.35;
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));

  let state = { kind: 'home' }, since = 0, last = -1;

  function text(lines, x, y, step, budget) {
    for (const line of lines) {
      if (budget <= 0) return [y, 0];
      g.fillText(line.slice(0, budget), x, y);
      budget -= line.length; y += step;
    }
    return [y, budget];
  }
  const header = (left, right) => {
    g.fillStyle = AMBER; g.fillRect(M, 44, W - M * 2, 56);
    g.fillStyle = '#140a04'; g.font = font(34, 600); g.fillText(left, M + 18, 84);
    g.textAlign = 'right'; g.fillText(right, W - M - 18, 84); g.textAlign = 'left';
  };

  const draw = {
    home(t) {
      const clock = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Freetown', hour: '2-digit', minute: '2-digit' }).format(new Date());
      g.font = font(32); g.fillStyle = DIM; g.fillText('Freetown', M, 92);
      g.textAlign = 'right'; g.fillText(clock, W - M, 92); g.textAlign = 'left';
      g.fillStyle = AMBER; g.font = '700 208px Barlow, sans-serif';
      g.fillText('Solomon', M - 6, 302); g.fillText('Wilson', M - 6, 478);
      const role = roles[Math.floor(t / 3.4) % roles.length], k = t % 3.4;
      const n = k < 2.6 ? Math.floor(k * 22) : Math.floor((3.4 - k) * 32);
      g.font = font(44); g.fillText(`> ${role.slice(0, n)}${t % 1 < 0.55 ? '█' : ''}`, M, 580);
      g.fillStyle = DIM; g.font = font(32); g.fillText('Pick something up from the desk', M, 690);
      return true;
    },
    page(t, s) {
      header(s.title, s.count);
      let y = 180, budget = Math.floor(t * 170);
      const total = s.paragraphs.join('').length;
      g.fillStyle = AMBER; g.font = font(39);
      for (const p of s.paragraphs) { [y, budget] = text(wrap(g, p, W - M * 2), M, y, 55, budget); y += 26; }
      return t * 170 < total;
    },
    reading(t, s) {
      header('Drive A', s.disk);
      g.fillStyle = AMBER; g.font = font(44); g.fillText('Reading disk', M, 330);
      g.strokeStyle = AMBER; g.lineWidth = 4; g.strokeRect(M, 372, W - M * 2, 50);
      const n = Math.min(30, Math.floor(t * 26)); for (let i = 0; i < n; i++) g.fillRect(M + 10 + i * 29.6, 382, 22, 30);
      return true;
    },
    project(t, s) {
      header(s.title, s.count);
      g.save(); g.translate(M + 10, 142); g.strokeStyle = AMBER; g.lineWidth = 3.5; art[s.art]?.(g, W - M * 2 - 20, 210, t); g.restore();
      g.fillStyle = FAINT; g.fillRect(M, 382, W - M * 2, 3);
      g.fillStyle = AMBER; g.font = font(35);
      const [y] = text(wrap(g, s.body, W - M * 2), M, 442, 47, Math.floor(t * 170));
      if (t * 170 > s.body.length) { g.fillStyle = DIM; g.font = font(30); g.fillText(s.stack, M, y + 14); }
      return s.art === 'route' || t < 5;
    },
  };

  return {
    mesh, uniforms,
    show(next, now) { state = next; since = now; last = -1; },
    // Repaint at 15 frames a second while something is changing, then leave the canvas alone.
    update(now) {
      uniforms.time.value = now;
      if (last === Infinity || now - last < 1 / 15) return;
      g.fillStyle = '#140a04'; g.fillRect(0, 0, W, H);
      const busy = draw[state.kind](now - since, state);
      map.needsUpdate = true;
      last = busy ? now : Infinity;
    },
  };
}
