// A pose is plain data. Actions produce poses, blending mixes them, the skeleton turns them into points.
import { BU, EAR_POSES, EXPRESSION_EARS } from './spec.mjs';
import { arcMix, clamp, lerp, smooth, sub } from './math.mjs';

export const SIDES = Object.freeze(['cream', 'pink']);
export const sign = side => (side === 'pink' ? 1 : -1);
const earCopy = name => ({ cream: { ...EAR_POSES[name].cream, flex: 0, sweep: 0 }, pink: { ...EAR_POSES[name].pink, flex: 0, sweep: 0 } });

// Arm reach is measured from the shoulder: [out from the body, up, forward]. Same numbers = mirrored pose.
const REST_ARM = [15, -51, 10];
export function restPose() {
  return {
    yaw: 0,                                        // degrees, + turns Bu to the viewer's right
    lift: 0,                                       // whole character off the ground (jumps)
    body: { x: 0, y: 0, z: 0, lean: 0, side: 0, twist: 0, squash: 1 },
    head: { yaw: 0, pitch: 0, roll: 0, dy: 0 },
    ears: { ...earCopy('up'), round: 0 },
    face: { expression: 'hello', blink: 0, look: [0, 0], mouth: null, deco: 0 },
    arms: {
      cream: { reach: [...REST_ARM], pole: [0.75, -0.2, -0.75], palm: 0, grip: 0, front: 0 },
      pink: { reach: [...REST_ARM], pole: [0.75, -0.2, -0.75], palm: 0, grip: 0, front: 0 },
    },
    feet: {
      cream: { x: -22, y: 0, z: 0, pitch: 0, out: 10, roll: 0 },
      pink: { x: 22, y: 0, z: 0, pitch: 0, out: 10, roll: 0 },
    },
    tail: 0,
    travel: [0, 0],                                // [forward, up] moved since t = 0, for the caller to apply
    props: [],
  };
}
// Set expression and matching official ears together. Pass ears: name to use another official ear shape.
export function express(p, expression, { ears = EXPRESSION_EARS[expression], deco = 1 } = {}) {
  p.face.expression = expression; p.face.deco = deco;
  const e = earCopy(ears);
  for (const s of SIDES) p.ears[s] = { ...e[s], flex: p.ears[s].flex, sweep: p.ears[s].sweep };
  return p;
}
// Point an arm at a place in Bu's own space ([x, y, z] in units, x < 0 = cream side).
export function handTo(p, side, at, shoulder = null) {
  const s = sign(side), sh = shoulder || [s * BU.shoulder.x, BU.shoulder.y + p.body.y, BU.shoulder.z + p.body.z];
  const d = sub(at, sh);
  p.arms[side].reach = [d[0] * s, d[1], d[2]];
  return p;
}
const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
function mixAny(a, b, k, key) {
  if (typeof a === 'number' && typeof b === 'number') return lerp(a, b, k);
  if (Array.isArray(a) && Array.isArray(b)) return key === 'reach' ? arcMix(a, b, k) : a.map((v, i) => mixAny(v, b[i], k));
  if (isObj(a) && isObj(b)) { const o = {}; for (const n of Object.keys(a)) o[n] = n in b ? mixAny(a[n], b[n], k, n) : a[n]; return o; }
  return k < 0.5 ? a : b;
}
const CLOSED = new Set(['happy', 'celebrate', 'proud', 'sleepy', 'listening']);
// k 0 = pose a, 1 = pose b. A different expression is swapped behind a blink, so faces never pop.
export function blendPose(a, b, k) {
  k = clamp(k);
  if (k <= 0) return a;
  if (k >= 1) return b;
  const o = mixAny({ ...a, props: null }, { ...b, props: null }, k);
  if (a.face.expression !== b.face.expression) {
    const w = 1 - Math.abs(2 * k - 1), src = k < 0.5 ? a : b;
    o.face.blink = CLOSED.has(src.face.expression) ? o.face.blink : Math.max(o.face.blink, smooth(w * 1.35));
    o.face.morph = smooth(w * 1.35);               // mouth closes and opens around the swap
    o.face.deco = src.face.deco * smooth(1 - w * 1.6);
  }
  o.face.mouth = k < 0.5 ? a.face.mouth : b.face.mouth;
  const same = JSON.stringify(a.props.map(p => p.kind)) === JSON.stringify(b.props.map(p => p.kind));
  o.props = same ? a.props.map((p, i) => mixAny(p, b.props[i], k)) : k < 0.5
    ? a.props.map(p => ({ ...p, scale: (p.scale ?? 1) * smooth(1 - 2 * k) }))
    : b.props.map(p => ({ ...p, scale: (p.scale ?? 1) * smooth(2 * k - 1) }));
  return o;
}
