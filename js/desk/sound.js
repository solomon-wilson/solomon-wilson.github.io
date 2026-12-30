// Rain and clicks are synthesised, so sound costs no download. It stays off until the visitor asks for it.
let ctx, master;

function noise(seconds) {
  const b = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return b;
}
function start() {
  ctx = new AudioContext();
  master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
  for (const [type, freq, gain] of [['lowpass', 520, 0.16], ['bandpass', 2600, 0.035]]) {
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noise(4); src.loop = true; f.type = type; f.frequency.value = freq; g.gain.value = gain;
    src.connect(f).connect(g).connect(master); src.start();
  }
}
export const sound = {
  on: false,
  toggle(force = !this.on) {
    this.on = force;
    if (!ctx) { if (!force) return; start(); }
    ctx.resume();
    master.gain.setTargetAtTime(force ? 1 : 0, ctx.currentTime, 0.3);
  },
  // kind: 'click' for switches, 'open' for arriving in the world inside
  play(kind) {
    if (!this.on) return;
    if (kind === 'open') { [262, 330, 392, 523].forEach((f, i) => { const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + i * 0.13; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.09, t + 0.05); g.gain.exponentialRampToValueAtTime(0.001, t + 1.8); o.connect(g).connect(master); o.start(t); o.stop(t + 1.9); }); return; }
    {
      const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
      o.type = 'square'; o.frequency.setValueAtTime(190, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.05);
      g.gain.setValueAtTime(0.1, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
      o.connect(g).connect(master); o.start(t); o.stop(t + 0.08);
    }
  },
};
