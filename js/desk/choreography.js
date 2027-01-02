// What the person does, as a function of time: walk in, reach for the headset, lift it, put it on.
import { Quaternion, Vector3 } from '../../vendor/three.min.js';

const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
const clamp = (t) => Math.min(1, Math.max(0, t));
const smooth = (a, b, t) => { const k = clamp((t - a) / (b - a)); return k * k * (3 - 2 * k); };
const mix = (a, b, k) => a + (b - a) * k;

export const T = { arrive: 1.9, touch: 2.9, lift: 3.15, worn: 4.45, rest: 5.3, end: 6.1 };
export const DROP = -0.78;          // how far the person's feet sit below the model's own origin
// Hand shapes, thumb to little finger: [sideways, three joint bends], in radians.
const RELAXED = [[0.3, 0.1, 0.15, 0.1], [0.04, 0.28, 0.32, 0.2], [0, 0.34, 0.4, 0.24], [-0.03, 0.4, 0.46, 0.28], [-0.08, 0.44, 0.48, 0.3]];
const OPEN = [[0.1, -0.1, 0.05, 0], [0.12, 0.05, 0.16, 0.1], [0.03, 0.05, 0.18, 0.1], [-0.08, 0.08, 0.2, 0.12], [-0.2, 0.1, 0.2, 0.12]];
export const HOLD = [[0, -0.01, -0.04, 0.39], [0.06, 0, 0.1, 0.08], [0, -0.1, 0.13, 0.5], [-0.06, 0, 0.1, 0.08], [-0.13, 0.1, 0.13, 0.05]];
// Where the wrist sits beside the headset, which way the fingers point and which way the palm faces.
export const GRAB = { at: [1.3, -0.44, -1.84], fingers: [-0.06, 0.34, 1], palm: [-1, 0.02, -0.1] };
const blend = (a, b, k) => a.map((row, f) => row.map((v, j) => mix(v, b[f][j], k)));
const STAND = V(0, DROP, -4.6), FROM = V(-15, DROP, -5.6);

export function choreograph(person, set, rest) {
  const { group } = person, headset = set.group, restQ = headset.quaternion.clone();
  const toModel = (p) => group.worldToLocal(p.clone());
  const level = new Quaternion(), headQ = new Quaternion(), gaze = V(), eyes = person.home('eye.L').clone().setX(0).sub(person.home('head'));

  function pose(t) {
    // Walk in from the left, then turn to face the desk.
    const w = clamp(t / T.arrive), go = w < 0.75 ? w / 0.75 * 0.86 : 0.86 + 0.14 * smooth(0.75, 1, w);
    const walking = 1 - smooth(1.35, T.arrive, t), stride = t * 7.6;
    group.position.lerpVectors(FROM, STAND, go); group.position.y += Math.abs(Math.sin(stride)) * 0.16 * walking;
    group.rotation.y = mix(1.4, 0, smooth(1.05, T.arrive + 0.15, t));
    const lean = smooth(T.arrive - 0.15, T.touch, t) * (1 - smooth(T.lift, T.worn, t));
    person.turnBy('spine1', 0.3 * lean + 0.03 * walking, Math.sin(stride) * 0.05 * walking); person.turnBy('spine2', -0.012 * Math.sin(t * 1.9)); person.turnBy('spine3', 0.3 * lean, -Math.sin(stride) * 0.1 * walking);
    const up = smooth(T.lift, T.worn, t), nod = Math.sin(clamp((t - 4.2) / 0.55) * Math.PI) * 0.1;
    person.turnBy('neck', 0.1 * lean + 0.12 * up * (1 - smooth(T.worn, T.rest, t))); person.turnBy('head', 0.3 * smooth(1.5, 2.3, t) * (1 - up) - 0.1 * lean + nod);
    for (const s of ['L', 'R']) {
      const swing = Math.sin(stride) * person.arms[s].side;
      person.turnBy(`thigh.${s}`, -swing * 0.5 * walking); person.turnBy(`calf.${s}`, Math.max(0, swing) * 0.7 * walking);
      person.turnBy(`clavicle.${s}`, 0, 0.12 * lean * -person.arms[s].side, 0);
    }
    group.updateMatrixWorld(true);

    // The headset: on its stand, then up to the eyes, then moving with the head.
    const face = person.home('head').clone().multiplyScalar(-1).add(V(0, 8.93, 2.12)), head = person.bone('head');
    const worn = head.localToWorld(face); head.getWorldQuaternion(headQ);
    if (up < 1) {
      headset.position.lerpVectors(rest, worn, up); headset.position.y += Math.sin(Math.PI * up) * 0.25; headset.position.z += Math.sin(Math.PI * up) * 1.35;
      headset.quaternion.slerpQuaternions(restQ, headQ, up); headset.rotateX(Math.sin(Math.PI * up) * 0.16);
    } else { headset.position.copy(worn); headset.quaternion.copy(headQ); }
    set.fold(smooth(3.3, 3.85, t) * (1 - smooth(T.worn - 0.2, T.worn + 0.15, t))); // so it slips around the head, not through it
    headset.updateMatrixWorld(true);

    // Eyes follow the headset until it covers them; the lids follow the eyes, and blink once on the way in.
    const aim = head.worldToLocal(headset.getWorldPosition(gaze)).sub(eyes), look = smooth(1.1, 1.9, t) * (1 - smooth(0.55, 0.9, up));
    const down = Math.min(0.38, Math.max(-0.2, -Math.atan2(aim.y, Math.hypot(aim.x, aim.z)))) * look, across = Math.min(0.4, Math.max(-0.4, Math.atan2(aim.x, aim.z))) * look;
    const blink = Math.max(0, 1 - Math.abs(t - 1.5) / 0.11, 1 - Math.abs(t - 3.35) / 0.11);
    for (const s of ['L', 'R']) { person.turnBy(`eye.${s}`, down, across); person.shift(`lid.${s}`, 0, -0.095 * Math.max(blink, 0.1 + down * 0.8), 0.01 * blink); }

    // Hands: swinging, then on the headset's sides, then back down.
    const near = smooth(T.arrive - 0.3, T.touch, t), away = smooth(T.worn + 0.55, T.rest + 0.4, t), hold = near * (1 - away);
    level.copy(group.quaternion).invert();
    for (const s of ['L', 'R']) {
      const side = person.arms[s].side, swing = Math.sin(stride) * side * walking, dir = (x, y, z) => V(x, y, z).normalize();
      const idle = V(side * 2.35, 0.55, 0.55 + swing * 1.5), idleF = dir(-side * 0.05, -1, 0.18 + swing * 0.3), idleP = dir(-side, 0, -0.75);
      const open = 0.75 * (1 - near) + 0.55 * away;
      const grab = toModel(headset.localToWorld(V(side * (GRAB.at[0] + open), GRAB.at[1], GRAB.at[2] - (1 - near) * 0.4)));
      const turnQ = headset.quaternion.clone().premultiply(level);
      const [f, p] = [GRAB.fingers, GRAB.palm].map(([x, y, z]) => dir(side * x, y, z).applyQuaternion(turnQ));
      const target = idle.clone().lerp(grab, hold); target.z += Math.sin(Math.PI * near) * 0.7 + Math.sin(Math.PI * away) * 1.1; target.x += side * Math.sin(Math.PI * away) * 0.9;
      person.reach(s, target, dir(side * mix(0.35, mix(0.62, 0.5, up), hold), mix(-0.2, mix(-1.25, -0.9, up), hold), mix(-1, mix(-0.2, 0.75, up), hold)), idleF.lerp(f, hold).normalize(), idleP.lerp(p, hold).normalize());
      const grip = smooth(T.touch - 0.25, T.lift, t) * (1 - smooth(T.worn + 0.5, T.worn + 0.8, t));
      person.hand(s, blend(blend(RELAXED, OPEN, hold), HOLD, grip));
    }
  }
  return { pose, end: T.end };
}
