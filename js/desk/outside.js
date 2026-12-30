// The view through the window: a rainy night over the Freetown hills, with traffic on the road below.
import { AdditiveBlending, Group, Mesh, MeshBasicMaterial, PlaneGeometry, ShaderMaterial } from '../../vendor/three.min.js';
import { canvas, random, texture } from './textures.js';

const W = 2048, H = 1024;
const ridge = (x, k) => [
  500 - 150 * Math.exp(-(((x - 1450) / 420) ** 2)) - 95 * Math.exp(-(((x - 560) / 300) ** 2)) + Math.sin(x * 0.011) * 13,
  600 - 120 * Math.exp(-(((x - 1050) / 360) ** 2)) - 70 * Math.exp(-(((x - 1850) / 260) ** 2)) + Math.sin(x * 0.016 + 2) * 11,
  710 - 60 * Math.exp(-(((x - 420) / 330) ** 2)) - 74 * Math.exp(-(((x - 1520) / 300) ** 2)) + Math.sin(x * 0.02 + 4) * 9,
][k];

function paint() {
  const r = random(77);
  const lights = canvas(W, H, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, W, H); });
  const l = lights.getContext('2d');
  const base = canvas(W, H, (g) => {
    const sky = g.createLinearGradient(0, 0, 0, 640);
    sky.addColorStop(0, '#0b1226'); sky.addColorStop(0.55, '#26304f'); sky.addColorStop(1, '#6b4f55');
    g.fillStyle = sky; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 70; i++) {
      const x = r() * W, y = r() * 420, s = 90 + r() * 220;
      const c = g.createRadialGradient(x, y, 0, x, y, s);
      c.addColorStop(0, r() > 0.45 ? '#5c668624' : '#060a1830'); c.addColorStop(1, '#0000');
      g.fillStyle = c; g.fillRect(x - s, y - s, s * 2, s * 2);
    }
    ['#1b2138', '#141829', '#0d101b'].forEach((tone, k) => {
      g.fillStyle = tone;
      g.beginPath(); g.moveTo(0, H);
      for (let x = 0; x <= W; x += 8) g.lineTo(x, ridge(x, k));
      g.lineTo(W, H); g.fill();
      // Houses climb each hill; they get larger toward the viewer.
      const size = [6, 11, 19][k], count = [900, 620, 300][k];
      for (let i = 0; i < count; i++) {
        const x = r() * W, top = ridge(x, k) + size, y = top + r() ** 1.4 * [150, 150, 130][k];
        const w = size * (1 + r() * 1.3), h = size * (0.7 + r() * 0.8);
        const warm = 24 + r() * 26;
        g.fillStyle = `rgb(${warm + k * 9},${warm * 0.85 + k * 6},${warm * 0.95 + k * 5})`; g.fillRect(x, y, w, h);
        g.fillStyle = r() > 0.6 ? '#4a2a22' : '#20202c'; g.fillRect(x - 1, y - size * 0.22, w + 2, size * 0.26);
        if (r() < 0.66) {
          const tint = ['#ffc878', '#ffdca0', '#ff9f4a', '#dfe8ff'][(r() * 4) | 0];
          l.fillStyle = tint; l.globalAlpha = 0.45 + r() * 0.55;
          const n = 1 + ((r() * 3) | 0);
          for (let j = 0; j < n; j++) l.fillRect(x + w * (0.15 + j * 0.3), y + h * 0.3, Math.max(1.6, size * 0.2), Math.max(1.8, size * 0.28));
        }
      }
    });
    // Road along the bottom of the hill.
    g.fillStyle = '#11131b'; g.fillRect(0, 838, W, H - 838);
    g.fillStyle = '#1d2029'; g.fillRect(0, 850, W, 78);
    g.fillStyle = '#06070b'; g.fillRect(0, 928, W, 96);
    l.globalAlpha = 1;
    for (let x = 60; x < W; x += 250) {
      g.fillStyle = '#08090e'; g.fillRect(x, 742, 5, 112);
      const glow = l.createRadialGradient(x + 16, 744, 0, x + 16, 744, 64);
      glow.addColorStop(0, '#ffb45c'); glow.addColorStop(0.12, '#c8792c'); glow.addColorStop(1, '#0000');
      l.globalCompositeOperation = 'lighter'; l.fillStyle = glow; l.fillRect(x - 60, 670, 150, 150);
      const wet = l.createLinearGradient(0, 850, 0, 960);
      wet.addColorStop(0, '#8a562a'); wet.addColorStop(1, '#0000');
      l.fillStyle = wet; l.globalAlpha = 0.5; l.fillRect(x + 5, 850, 22, 100); l.globalAlpha = 1;
    }
    // Mast on the ridge.
    g.fillStyle = '#0a0d18'; g.fillRect(1448, 210, 4, 150);
    l.fillStyle = '#ff4030'; l.beginPath(); l.arc(1450, 210, 5, 0, 7); l.fill();
    // Palms in front.
    for (const [px, py, s] of [[250, 850, 1.25], [1290, 850, 0.95], [1810, 860, 1.4]]) {
      g.strokeStyle = g.fillStyle = '#05070c'; g.lineWidth = 11 * s;
      g.beginPath(); g.moveTo(px, py); g.quadraticCurveTo(px + 26 * s, py - 130 * s, px + 8 * s, py - 260 * s); g.stroke();
      for (let i = 0; i < 11; i++) {
        const a = -Math.PI + (i / 10) * Math.PI + (r() - 0.5) * 0.2, len = (105 + r() * 35) * s;
        const x0 = px + 8 * s, y0 = py - 260 * s;
        for (let t = 0.1; t < 1; t += 0.035) {
          const x = x0 + Math.cos(a) * len * t, y = y0 + Math.sin(a) * len * t * 0.75 + t * t * 72 * s;
          g.lineWidth = 2.6 * s; g.beginPath(); g.moveTo(x, y);
          g.lineTo(x + Math.cos(a) * 11 * s, y + (26 * Math.sin(t * 3) + 5) * s); g.stroke();
        }
      }
    }
  });
  return { base, lights };
}

function vehicle(kind) {
  const bus = kind === 'bus', w = bus ? 512 : 256;
  const c = canvas(w, 192, (g) => {
    const top = bus ? 30 : 64;
    g.fillStyle = bus ? '#1f4c86' : '#8a8f96';
    g.beginPath(); g.roundRect(20, top, w - 40, 160 - top, bus ? 14 : 24); g.fill();
    g.fillStyle = bus ? '#dfe6ee' : '#6c2f2a'; g.fillRect(20, 112, w - 40, bus ? 14 : 22);
    const n = bus ? 9 : 4, step = (w - 64) / n;
    for (let i = 0; i < n; i++) { g.fillStyle = '#ffdf9f'; g.fillRect(32 + i * step, top + 14, step - 8, bus ? 44 : 28); if (i % 2) { g.fillStyle = '#3a2a20'; g.beginPath(); g.arc(32 + i * step + step / 2, top + 48, 11, 0, 7); g.fill(); } }
    g.fillStyle = '#050505';
    for (const x of [w * 0.2, w * 0.8]) { g.beginPath(); g.arc(x, 160, 20, 0, 7); g.fill(); }
    g.fillStyle = '#fff6d8'; g.fillRect(w - 28, 128, 10, 14);
    g.fillStyle = '#ff3a26'; g.fillRect(18, 128, 8, 14);
  });
  return new Mesh(new PlaneGeometry(bus ? 4.4 : 2.2, 1.65), new MeshBasicMaterial({ map: texture(c), transparent: true }));
}

export function createOutside(width, height) {
  const group = new Group();
  const { base, lights } = paint();
  const uniforms = { base: { value: texture(base) }, lights: { value: texture(lights) }, time: { value: 0 }, power: { value: 1 } };
  const view = new Mesh(new PlaneGeometry(34, 17), new ShaderMaterial({
    uniforms,
    vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `
      uniform sampler2D base, lights; uniform float time, power; varying vec2 v;
      float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      void main(){
        vec3 c = texture2D(base,v).rgb;
        float cell = h(floor(v*vec2(170.,85.)));
        float twinkle = .8+.2*sin(time*(1.+cell*3.)+cell*40.);
        float grid = mix(step(.86,cell), 1., power);   // in a power cut only the generators stay on
        c += texture2D(lights,v).rgb*twinkle*grid*1.9;
        gl_FragColor = vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  view.position.set(0, 0.4, -12);
  group.add(view);

  const traffic = [vehicle('bus'), vehicle('van'), vehicle('van')];
  traffic.forEach((m, i) => { m.position.set(-20 - i * 13, -6.15 - (i === 0 ? 0.25 : 0), -11.5 + i * 0.05); m.userData.speed = [2.1, 3.1, 2.7][i]; group.add(m); });

  const rain = new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending,
    uniforms: { time: uniforms.time, ratio: { value: width / height } },
    vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `
      uniform float time, ratio; varying vec2 v;
      float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
      float streak(vec2 p, float n, float speed){
        p.x += p.y*.045; p.x*=n; float id=floor(p.x); float o=h(vec2(id,3.));
        float y=fract(p.y*.8+time*speed*(.8+o*.5)+o*9.);
        float x=abs(fract(p.x)-.5);
        return smoothstep(.075,.0,x)*smoothstep(.0,.03,y)*smoothstep(.2,.03,y)*step(.42,h(vec2(id,8.)));
      }
      float beads(vec2 p, float n){
        vec2 q=p*n, id=floor(q); float o=h(id); vec2 c=fract(q)-.5-vec2(h(id+4.)-.5,h(id+9.)-.5)*.6;
        float s=.05+.13*o; float d=length(c*vec2(1.,.8));
        return smoothstep(s,s*.55,d)*(.25+smoothstep(-.02,.1,c.y))*step(.5,o);
      }
      float runner(vec2 p){
        p.x*=11.; float id=floor(p.x), o=h(vec2(id,1.)); if(o<.45) return 0.;
        float t=fract(time*(.035+o*.05)+o*7.); float y=1.08-t*1.2;
        float x=fract(p.x)-.5+sin(p.y*17.+o*20.)*.09;
        float head=smoothstep(.1,.03,length(vec2(x,(p.y-y)*8.)));
        float tail=smoothstep(.045,.0,abs(x))*step(y,p.y)*smoothstep(.45,.0,p.y-y)*.28;
        return head*.8+tail;
      }
      void main(){
        vec2 p=vec2(v.x*ratio,v.y);
        float a=streak(p,60.,1.5)*.17+streak(p+3.,34.,2.)*.13;
        a+=beads(p,26.)*.13+beads(p+7.,47.)*.09+runner(p)*.38;
        gl_FragColor=vec4(vec3(.72,.82,1.)*a,1.);
        #include <colorspace_fragment>
      }`,
  });
  const glass = new Mesh(new PlaneGeometry(width, height), rain);
  glass.position.z = -0.12;
  group.add(glass);

  return {
    group,
    setPower(v) { uniforms.power.value = v; },
    update(t, dt) {
      uniforms.time.value = t;
      for (const m of traffic) { m.position.x += m.userData.speed * dt; if (m.position.x > 19) m.position.x = -19 - Math.random() * 16; }
    },
  };
}
