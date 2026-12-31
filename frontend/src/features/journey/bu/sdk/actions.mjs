// Motion library. Every action is a pure function (t seconds, options) -> pose.
// ACTIONS[name] = { fn, duration, loop, yaw, tags, note }. Loops repeat seamlessly after `duration`.
import { BU } from './spec.mjs';
import { add, backOut, clamp, DEG, easeIn, easeOut, hash, keys, lerp, linear, mod, PI, progress, smooth, TAU } from './math.mjs';
import { blendPose, express, handTo, restPose, SIDES, sign } from './pose.mjs';
import { rollShift } from './skeleton.mjs';

const sin = Math.sin, cos = Math.cos;
// Eyelids: quick close, slower open, at the given times inside a loop of length n.
const blinkAt = (t, n, times) => { let b = 0; const u = mod(t, n); for (const x of times) { const d = u - x; if (d > -0.07 && d < 0.13) b = Math.max(b, d < 0 ? smooth(1 + d / 0.07) : smooth(1 - d / 0.13)); } return b; };
const osc = (t, period, phase = 0) => sin((t / period + phase) * TAU);
function base(t, n = 3.2, { blinks = [2.35], breathe = 1, expression = null } = {}) {
  const p = restPose(), b = osc(t, n);
  p.body.squash = 1 + 0.016 * b * breathe; p.head.dy = 0.9 * b * breathe; p.face.blink = blinkAt(t, n, blinks); p.face.clock = t;
  for (const s of SIDES) { p.arms[s].reach[1] += 1.1 * b * breathe; p.arms[s].reach[0] += 0.7 * b * breathe; p.ears[s].flex = sign(s) * 1.4 * osc(t, n, -0.12) * breathe; }
  if (expression) express(p, expression);
  p.face.clock = t; return p;
}
const arm = (p, side, reach, o = {}) => { Object.assign(p.arms[side], { reach }, o); return p; };
const both = (p, reach, o = {}) => { for (const s of SIDES) arm(p, s, [...reach], { ...o }); return p; };

// ---- ground poses shared by several actions
function seat(p, { height = 0, spread = 33, splay = 20 } = {}) {
  const h = clamp(height, 0, 120);
  p.body.y = BU.torso.pelvisR + 4.5 + h - BU.torso.pelvis[1];
  for (const s of SIDES) {
    const k = sign(s), hang = clamp((h - 6) / 30);
    p.feet[s] = { x: k * lerp(spread, 23, hang), y: lerp(0, Math.max(0, h - 34), hang), z: lerp(41, 38, hang), pitch: lerp(66, 0, hang), out: lerp(splay, 6, hang), free: 1 };
  }
  return p;
}
const twoHandsOn = (p, y, z, half, o = {}) => { for (const s of SIDES) { handTo(p, s, [sign(s) * half, y, z]); Object.assign(p.arms[s], { grip: 1, pole: [1, -0.7, -0.3], ...o }); } return p; };

// ---- locomotion. u = cycles done; stance feet move exactly with the ground, so they cannot slide.
export const GAIT = Object.freeze({
  walk: { cycle: 0.88, stride: 82, stance: 0.6, lift: 15 },
  run: { cycle: 0.5, stride: 156, stance: 0.34, lift: 26 },
  carry: { cycle: 1.0, stride: 70, stance: 0.62, lift: 12 },
  hop: { cycle: 0.72, stride: 96 },
});
function stepFeet(p, u, g) {
  const back = [], reach = g.stance * g.stride / 2;
  SIDES.forEach((s, i) => {
    const q = mod(u + i * 0.5, 1), k = sign(s), F = p.feet[s];
    if (q < g.stance) {                               // planted: slides back at body speed, flat then heel lifts
      const v = q / g.stance; F.z = reach - v * g.stance * g.stride; F.y = 0;
      F.pitch = v < 0.18 ? lerp(16, 0, smooth(v / 0.18)) : -26 * smooth((v - 0.68) / 0.32);
    } else {
      const v = (q - g.stance) / (1 - g.stance);
      F.z = lerp(-reach, reach, smooth(v)); F.y = g.lift * sin(PI * Math.pow(v, 0.85)); F.pitch = keys(v, [[0, -26], [0.3, -34], [0.75, 14], [1, 16]]);
    }
    F.roll = rollShift(F.pitch); F.z += F.roll;       // roll over heel and toes instead of pivoting
    F.x = k * 15; F.out = 4; back[i] = -cos((q - g.stance / 2) * TAU);
  });
  return back;
}
function walk(t, o = {}) {
  const g = GAIT.walk, u = o.distance !== undefined ? o.distance / g.stride : t / g.cycle, n = g.cycle * 3;
  const p = base(o.distance !== undefined ? u * g.cycle : t, n, { breathe: 0, blinks: [1.9] });
  stepFeet(p, u, g); const w = cos((u - g.stance / 2) * TAU), b2 = cos((2 * u - g.stance) * TAU);
  p.yaw = 58; p.body.lean = 4; p.body.twist = -7 * w; p.body.side = 1.8 * sin((u - 0.3) * TAU);
  p.body.y = -1.5 - 1.6 * b2; p.body.squash = 1 + 0.014 * b2;
  p.head.dy = -1.2 * cos((2 * u - g.stance - 0.12) * TAU); p.head.roll = -2.2 * sin((u - 0.36) * TAU); p.head.pitch = -1.5;
  SIDES.forEach((s, i) => { const v = (i ? -1 : 1) * w; arm(p, s, [16, -46 + 5 * Math.abs(v), 4 - 24 * v], { pole: [0.8, -0.4, -0.9] }); });
  p.tail = 5 * sin(u * TAU); p.travel = [u * g.stride, 0]; return p;
}
function run(t, o = {}) {
  const g = GAIT.run, u = o.distance !== undefined ? o.distance / g.stride : t / g.cycle;
  const p = base(0, 1, { breathe: 0, blinks: [], expression: o.expression || 'happy' }); p.face.clock = u * g.cycle;
  stepFeet(p, u, g); const w = cos((u - g.stance / 2) * TAU), air = cos((2 * u - g.stance) * TAU);
  p.yaw = 62; p.body.lean = 15; p.body.twist = -11 * w; p.body.y = -5 - 5.5 * air; p.body.squash = 1 - 0.035 * air;
  for (const s of SIDES) if (p.feet[s].y > 0.01) p.feet[s].y += Math.max(0, -air) * 5;
  p.head.pitch = -6; p.head.dy = -2 * cos((2 * u - g.stance - 0.14) * TAU);
  SIDES.forEach((s, i) => { const v = (i ? -1 : 1) * w; arm(p, s, [17, -25 + 7 * v, 13 - 32 * v], { pole: [0.6, -0.5, -1], grip: 0 }); });
  for (const s of SIDES) p.ears[s].sweep = -24 - 5 * cos((2 * u - g.stance - 0.2) * TAU);
  p.tail = 8 * sin(u * TAU); p.travel = [u * g.stride, 0]; return p;
}
function hop(t, o = {}) {
  const g = GAIT.hop, u = o.distance !== undefined ? o.distance / g.stride : t / g.cycle, q = mod(u, 1);
  const p = base(0, 1, { breathe: 0, blinks: [], expression: o.expression || 'hello' }); p.face.clock = u * g.cycle; p.face.blink = blinkAt(u, 4, [2.1]);
  // 0-.2 land and crouch, .2-.32 push off, .32-1 airborne
  const a = clamp((q - 0.32) / 0.68), air = q > 0.32 ? 4 * a * (1 - a) : 0, crouch = q < 0.2 ? smooth(q / 0.1) * (q < 0.1 ? 1 : 1) : 1 - smooth((q - 0.2) / 0.12);
  p.yaw = o.travel === false ? 0 : 50; p.lift = 34 * air; const c = q < 0.32 ? crouch : 0;
  p.body.y = -15 * c; p.body.squash = 1 - 0.12 * c + 0.07 * (q > 0.32 ? sin(PI * a) : 0); p.body.lean = 6 * c + 3 * air;
  // feet stay on one spot while on the ground: body glides over them
  const ground = q < 0.32 ? 0.16 * g.stride - q * g.stride : lerp(-0.16 * g.stride, 0.16 * g.stride, smooth(a));
  for (const s of SIDES) { const F = p.feet[s]; F.z = o.travel === false ? 0 : ground; F.y = 7 * air; F.pitch = q > 0.32 ? keys(a, [[0, -34], [0.35, -22], [0.8, 12], [1, 0]]) : -34 * smooth((q - 0.24) / 0.08); if (o.travel !== false) { F.roll = rollShift(F.pitch); F.z += F.roll; } arm(p, s, [lerp(17, 27, air), lerp(-45, -18, air) - 4 * c, lerp(2, 14, air) - 12 * c]); }
  p.tail = 4 * air; p.travel = [u * g.stride, 0]; return p;
}
// ---- stairs. Each cycle climbs two steps. progress (steps climbed) can be driven by the scene.
// Without `steps` the flight has no end, which makes the loop. With `steps` Bu starts with both feet on the floor
// (progress STAIRS.start) and ends with both feet on the landing (progress steps + STAIRS.finish).
export const STAIRS = Object.freeze({ rise: 21, run: 44, cycle: 1.25, start: -0.92, finish: 0.96, end: 0.72 });
// n at full speed, eased out of `from` before half a step and into `to` after the last half step
const hermite = (s, a, b, va, vb) => { const q = s * s * (3 - 2 * s); return a * (1 - q) + b * q + va * s * (1 - s) ** 2 - vb * s * s * (1 - s); };
const flight = (n, steps, over) => { const L0 = 0.5 - STAIRS.start, L1 = 0.5 + STAIRS.finish; return n < 0.5 ? hermite(clamp((n - STAIRS.start) / L0), 0, 0.5, 0, L0) : n > steps - 0.5 ? hermite(clamp((n - steps + 0.5) / L1), steps - 0.5, steps + over, L1, 0) : n; };
function climb(t, o = {}) {
  const S = STAIRS, N = o.steps, n = o.progress !== undefined ? o.progress : t / S.cycle * 2, p = base(t, S.cycle * 2, { breathe: 0, blinks: [1.6], expression: o.expression || 'hello' });
  // body position along the flight: x = n steps, y rises with it
  const X = (N ? flight(n, N, S.end) : n) * S.run, Y = (N ? flight(n, N, 0) : n) * S.rise;
  // step k: tread centre at x = (k + end) * run, y = k * rise. The foot arrives ahead of the body.
  const treadX = k => (N && k < 0 ? 0 : (N ? Math.min(k, N) : k) + S.end) * S.run, treadY = k => (N ? clamp(k, 0, N) : k) * S.rise;
  SIDES.forEach((s, i) => {
    // foot i stands on steps i, i+2, i+4... ; it swings while the other one carries
    const m = (n - i) / 2, c = Math.floor(m), f = m - c, from = 2 * c + i, last = N && from >= N, sw = last ? 0 : clamp((f - 0.56) / 0.42), k = smooth(sw);
    const fx = lerp(treadX(from), treadX(from + 2), k), fy = lerp(treadY(from), treadY(from + 2), smooth(clamp(sw * 1.55))) + 13 * sin(PI * sw);
    const F = p.feet[s]; F.z = fx - X; F.y = fy - Y; F.x = sign(s) * 14; F.out = 3; F.pitch = last ? 0 : sw > 0 && sw < 1 ? keys(sw, [[0, -24], [0.35, -18], [0.8, 8], [1, 0]]) : -24 * smooth((f - 0.42) / 0.14); if (f > 0.98) F.pitch = 0; F.roll = rollShift(F.pitch); F.z += F.roll;
  });
  const w = sin(n * PI), on = N ? smooth((n - S.start) / 0.8) * (1 - smooth((n - N - 0.1) / 0.8)) : 1;
  // lowest when both legs are stretched, always inside their reach: without this the solver would hold the hips down and let go at once
  p.yaw = 60; p.body.y = -1 - (6.4 + 4.3 * cos(n * TAU)) * on; p.body.z = -1; p.body.lean = 10 * on; p.body.twist = 5 * w; p.head.pitch = -9 * on; p.head.dy = -1.2 * cos(n * TAU);
  SIDES.forEach((s, i) => { const v = (i ? 1 : -1) * w; arm(p, s, [17, -36 + 6 * v, 10 + 20 * v], { pole: [0.8, -0.4, -0.9] }); });
  p.travel = [X, Y]; return p;
}

// ---- library
const A = {
  idle: [t => base(t), 3.2, 1, 'Breathing, one blink, ears drift. Default between other actions.'],
  blink: [t => { const p = base(t, 1.6, { blinks: [0.55, 0.85] }); return p; }, 1.6, 1, 'Double blink.'],
  wave: [t => {
    const n = 1.6, p = base(t, n, { blinks: [1.25] }), w = osc(t, 0.8);
    arm(p, 'pink', [55 + 8 * w, 30 - 3 * w, 14], { palm: 1, pole: [0.7, -1, -0.2] }); p.head.roll = -5 + 1.5 * osc(t, n); p.body.side = -2.5; p.waveLines = 0.35 + 0.65 * Math.abs(w); p.body.y = -1; return p;
  }, 1.6, 1, 'Raised pink-side paw, the pose of the official "hello".'],
  lookAround: [t => {
    const n = 4.8, u = mod(t, n), p = base(t, n, { blinks: [0.62, 2.55, 4.35] });
    p.head.yaw = keys(u, [[0.5, 0], [1.0, -42], [2.2, -42], [2.9, 40], [4.1, 40], [4.7, 0]]); p.face.look = keys(u, [[0.35, [0, 0]], [0.6, [-4, 1]], [2.2, [-3, 1]], [2.5, [4, 0]], [4.0, [3, 0]], [4.4, [0, 0]]]);
    p.body.twist = p.head.yaw * 0.16; p.head.roll = p.head.yaw * 0.09; p.head.pitch = keys(u, [[1.2, 0], [1.6, -7], [2.1, -7], [2.8, 0]]);
    p.ears.cream.flex += keys(u, [[1, 0], [1.3, -16], [2.1, -16], [2.6, 0]]); p.ears.pink.flex += keys(u, [[3, 0], [3.3, 16], [4, 16], [4.5, 0]]); return p;
  }, 4.8, 1, 'Eyes lead, head follows, the ear on that side listens.'],
  talk: [(t, o) => {
    const n = 2.4, p = base(t, n, { blinks: [1.1] }), g = osc(t, 1.2);
    p.face.mouth = o.mouth || (o.visemes ? visemeAt(t, o.visemes) : babble(t)); p.head.pitch = 2.5 * osc(t, 0.6); p.head.roll = 2.5 * osc(t, 2.4); p.head.dy += 0.8 * osc(t, 0.6, 0.2);
    arm(p, 'pink', [34 + 6 * g, -14 + 9 * osc(t, 1.2, 0.2), 32], { palm: 0.9, pole: [0.8, -0.9, -0.3] }); arm(p, 'cream', [24, -34 + 5 * osc(t, 1.2, 0.6), 22]); return p;
  }, 2.4, 1, 'Mouth shapes plus an explaining paw. Pass mouth or visemes for real timing. Not phoneme lip-sync by itself.'],
  think: [t => {
    const n = 3.2, p = base(t, n, { blinks: [2.5], expression: 'thinking' }); p.face.clock = t;
    p.head.roll = -6 + 1.5 * osc(t, n); p.head.pitch = -5; p.face.look = [2 * osc(t, n), 2.5]; p.body.side = -2;
    handTo(p, 'pink', [21, 121 + 1.4 * osc(t, 0.8), 60]); Object.assign(p.arms.pink, { front: 1, pole: [1, -1.1, 0] }); handTo(p, 'cream', [10, 78, 47]); p.arms.cream.pole = [1, -0.6, -0.2]; return p;
  }, 3.2, 1, 'Paw on the chin, one ear folded.'],
  confused: [t => {
    const n = 2.8, p = base(t, n, { blinks: [0.4, 0.62, 2.1], expression: 'thinking' }); p.face.clock = t; const k = osc(t, n);
    p.head.roll = 9 * k; p.head.yaw = -5 * k; p.body.side = 3 * k; const up = 0.5 + 0.5 * osc(t, 1.4);
    both(p, [44, -16 + 7 * up, 20], { palm: 1, pole: [0.5, -1, -0.3] }); p.body.y = -1; p.head.dy -= 1.5 * up; p.ears.cream.flex += -8 * k; p.ears.pink.flex += -6 * k; return p;
  }, 2.8, 1, 'Shrug with open paws, head tips side to side.'],
  happy: [t => {
    const n = 1.2, p = base(t, n, { breathe: 0, blinks: [], expression: 'happy' }), b = Math.abs(sin(t / n * TAU)), k = osc(t, n);
    p.lift = 9 * b; p.body.squash = 0.965 + 0.06 * b; p.body.side = 4 * k; p.head.roll = 5 * osc(t, n, -0.06); p.body.y = -4 * (1 - b);
    both(p, [27 + 5 * b, -13 + 8 * b, 30], { palm: 0, pole: [1, -0.8, -0.2] }); for (const s of SIDES) p.feet[s].pitch = -14 * b; p.tail = 7 * osc(t, 0.3); return p;
  }, 1.2, 1, 'Small bouncy sway.'],
  sad: [t => {
    const n = 3.6, p = base(t, n, { breathe: 1.2, blinks: [1.5], expression: 'sad' }); p.body.lean = 6; p.head.pitch = 9; p.body.y = -3; p.head.roll = 2.5 * osc(t, n); p.head.dy -= 2;
    both(p, [9, -53, 15]); for (const s of SIDES) { p.feet[s].out = -8; p.ears[s].flex += sign(s) * 2 * osc(t, n, 0.1); } p.face.tear = 2.2 * mod(t, n) / n * smooth((n - mod(t, n)) * 4); p.face.look = [0, -2.5]; return p;
  }, 3.6, 1, 'Drooping ears, toes in. Always pair with an encouraging line.'],
  surprise: [t => {
    const u = Math.max(0, t), before = base(0, 3.2, { blinks: [] }), p = express(base(0, 3.2, { blinks: [] }), 'wow');
    p.lift = keys(u, [[0.16, 0], [0.34, 26, easeOut], [0.52, 0, easeIn]]); const land = keys(u, [[0.5, 0], [0.58, 1], [0.86, 0]]);
    p.body.y = -9 * land; p.body.squash = 1 + keys(u, [[0.14, 0], [0.24, 0.09], [0.5, 0.03], [0.58, -0.08], [0.86, 0.012], [1.1, 0]]);
    both(p, [48, -4, 22], { palm: 1, pole: [0.4, -1, -0.3] }); for (const s of SIDES) { p.ears[s].l1 += 4; p.ears[s].l2 += 4; p.feet[s].pitch = p.lift > 0 ? -18 : 0; p.arms[s].reach[1] += 2 * osc(u, 0.24) * clamp(1.2 - u); }
    const wait = base(0, 3.2, { blinks: [] }); wait.body.y = -7 * smooth(u / 0.14); wait.body.squash = 1 - 0.07 * smooth(u / 0.14); return blendPose(u < 0.16 ? wait : wait, p, smooth((u - 0.12) / 0.12));
  }, 1.4, 0, 'Crouch, pop up, land. Holds the last pose.'],
  sleep: [t => {
    const n = 4, p = base(t, n, { breathe: 0, blinks: [], expression: 'sleepy' }), b = osc(t, n); seat(p); p.body.squash = 1 + 0.03 * b; p.face.clock = t;
    p.body.lean = 5 + b; p.body.side = 3; p.head.pitch = 7 - 2 * b; p.head.roll = 9 + 1.5 * b; for (const s of SIDES) handTo(p, s, [sign(s) * 14, 50 + 1.5 * b, 47]); return p;
  }, 4, 1, 'Sitting asleep, slow breathing, drifting z.'],
  jump: [t => {
    const u = Math.max(0, t), p = base(0, 3.2, { blinks: [] }), a = clamp((u - 0.32) / 0.56), air = u > 0.32 && u < 0.88 ? 4 * a * (1 - a) : 0; if (u > 0.3 && u < 0.95) express(p, 'happy');
    const crouch = keys(u, [[0, 0], [0.24, 1], [0.33, 0, easeIn], [0.88, 0], [0.96, 0.9], [1.2, 0]]);
    p.lift = 82 * air; p.body.y = -17 * crouch; p.body.squash = 1 - 0.13 * crouch + 0.09 * air * (a < 0.5 ? 1 : 0.4); p.body.lean = 8 * crouch;
    const up = keys(u, [[0, 0], [0.22, -0.55], [0.46, 1], [0.72, 0.8], [0.92, 0.1], [1.15, 0]]);
    both(p, [lerp(15, 47, clamp(up)), up < 0 ? lerp(-51, -46, -up / 0.55) : lerp(-51, 30, up), up < 0 ? lerp(10, -22, -up / 0.55) : lerp(10, 12, up)], { palm: clamp(up), pole: [0.7, -0.9, -0.4] });
    for (const s of SIDES) { p.feet[s].y = 13 * air; p.feet[s].pitch = air > 0 ? keys(a, [[0, -36], [0.5, -20], [0.85, 10], [1, 0]]) : -36 * smooth((u - 0.26) / 0.06) * (u < 0.33 ? 1 : 0); } return p;
  }, 1.3, 0, 'One full jump with anticipation and landing.'],
  hop: [hop, GAIT.hop.cycle, 1, 'Two-foot bunny hop. travel:false hops on the spot.'],
  walk: [walk, GAIT.walk.cycle * 3, 1, 'Use distance: to drive it from the scene.'],
  run: [run, GAIT.run.cycle, 1, 'Ears stream back, short flight phase.'],
  sit: [(t, o) => { const p = base(t, 3.2); seat(p, { height: o.seat || 0 }); for (const s of SIDES) { handTo(p, s, [sign(s) * 33, 54 + (o.seat || 0), 30]); p.feet[s].out += 4 * osc(t, 3.2, s === 'pink' ? 0 : 0.5); } return p; }, 3.2, 1, 'On the floor, or on a seat: { seat: height in units }.'],
  celebrate: [t => {
    const n = 1.0, u = mod(t, n) / n, p = base(0, 1, { breathe: 0, blinks: [], expression: 'celebrate' }), a = clamp((u - 0.2) / 0.62), air = u > 0.2 && u < 0.82 ? 4 * a * (1 - a) : 0, c = u < 0.2 ? cos(u / 0.2 * PI / 2) : smooth((u - 0.8) / 0.2) * (u > 0.8 ? 1 : 0); p.face.clock = t;
    p.lift = 40 * air; p.body.y = -11 * c; p.body.squash = 1 - 0.09 * c + 0.06 * air; const w = osc(t, 0.5);
    both(p, [55, 33 + 5 * air, 12], { palm: 1, pole: [0.8, -0.8, -0.2] }); for (const s of SIDES) { p.arms[s].reach[0] += 4 * w * sign(s); p.feet[s].y = 6 * air; p.feet[s].pitch = -24 * air; p.feet[s].x += sign(s) * 5 * air; } p.head.roll = 4 * osc(t, 1); p.tail = 7 * osc(t, 0.25); return p;
  }, 1.0, 1, 'Jumping with both paws up, confetti. For level-ups and streaks.'],
  write: [(t, o) => {
    const n = 3.2, p = base(t, n, { blinks: [2.7], expression: 'writing' }), u = mod(t, n) / n, k = u < 0.86 ? u / 0.86 : 1 - smooth((u - 0.86) / 0.14), s = lerp(-4, 32, k), z = 62; seat(p, { spread: 26, splay: 8 });
    p.yaw = 26; p.body.lean = 9; p.head.pitch = 9; p.head.roll = -4 + 1.5 * osc(t, n); p.face.look = [lerp(-2, 3, k), -2.5]; const j = u < 0.86 ? 2.4 * sin(t * 21) : 5 * sin(PI * (u - 0.86) / 0.14);
    const tip = [s, 62.5 + Math.max(0, j) * 0.8, z]; handTo(p, 'pink', [tip[0] + 15, tip[1] + 15, z - 3]); Object.assign(p.arms.pink, { grip: 1, pole: [1, -0.2, -0.6] }); handTo(p, 'cream', [-31, 70, z - 8]); p.arms.cream.pole = [1, -0.3, -0.5];
    p.props = [{ kind: 'desk', at: [8, 47, z], layer: 'body' }, { kind: 'notebook', at: [14, 57, z], layer: 'body', ink: k }, { kind: 'pencil', at: tip, layer: 'front', rot: 46 + 3 * sin(t * 10.5), scale: 0.86 }]; return p;
  }, 3.2, 1, 'At a low desk with the official pencil.'],
  read: [(t, o) => {
    const n = 4, p = base(t, n, { blinks: [1.9, 3.3] }), u = mod(t, n) / n; if (o.seated) seat(p);
    const y = o.seated ? 66 : 82; p.head.pitch = 7; p.face.look = [keys(u, [[0, -3.5], [0.36, 3.5], [0.42, -3.5], [0.78, 3.5], [0.86, -3.5, smooth], [1, -3.5]]), -3]; p.head.yaw = p.face.look[0] * 0.9;
    const flip = clamp((u - 0.8) / 0.14); twoHandsOn(p, y - 6 + 0.8 * osc(t, n), 50, 44); if (flip > 0 && flip < 1) { p.arms.pink.reach[1] += 7 * sin(PI * flip); p.arms.pink.reach[0] -= 10 * sin(PI * flip); }
    p.props = [{ kind: 'book', at: [0, y + 0.8 * osc(t, n), 56], flip: flip > 0 && flip < 1 ? flip : 0, color: o.color }]; return p;
  }, 4, 1, 'Open book, eyes scan lines, page turn. { seated: true } to sit.'],
  hold: [(t, o) => { const n = 3.2, p = base(t, n, { blinks: [2.35], expression: o.expression || 'hello' }), prop = o.prop || 'star', y = 84 + 1.2 * osc(t, n); const w = PROP_GRIP[prop] || PROP_GRIP.star; twoHandsOn(p, y + w.hand, 48, w.half); p.props = [{ kind: prop, at: [0, y + w.y, 56], ...(o.propOptions || {}) }]; p.head.pitch = 2; return p; }, 3.2, 1, 'Any prop in both paws: { prop: "star" | "card" | "closedBook" | "books" | "box" | your own }.'],
  carry: [(t, o) => {
    const g = GAIT.carry, u = o.distance !== undefined ? o.distance / g.stride : t / g.cycle, p = base(t, 3, { breathe: 0, blinks: [1.9], expression: o.expression || 'hello' }), prop = o.prop || 'books', w = PROP_GRIP[prop] || PROP_GRIP.star;
    stepFeet(p, u, g); const b2 = cos((2 * u - g.stance) * TAU); p.yaw = 52; p.body.lean = -5; p.body.y = -2.5 - 1.4 * b2; p.head.pitch = -3; p.head.roll = -1.5 * sin(u * TAU); p.head.dy = -cos((2 * u - 0.75) * TAU); p.body.side = 1.6 * sin((u - 0.3) * TAU);
    const y = 74 - 1.5 * b2; twoHandsOn(p, y + w.hand, 44, w.half * 0.72); p.props = [{ kind: prop, at: [0, y + w.y, 52], wobble: 1.1 * sin((u - 0.1) * TAU), ...(o.propOptions || {}) }]; p.travel = [u * g.stride, 0]; return p;
  }, 3, 1, 'Walks while holding a prop. distance: drives it.'],
  pickUp: [pickUp, 1.6, 0, 'Bends down, takes a prop from the floor (or from a surface: { height }) and stands up with it. Then use carry or hold.'],
  putDown: [(t, o) => pickUp(LIFT.duration - clamp(t, 0, LIFT.duration), o), 1.6, 0, 'pickUp in reverse.'],
  climb: [climb, STAIRS.cycle, 1, 'Up a flight of stairs; draw it with drawStairs().'],
  listen: [t => { const n = 2.4, p = base(t, n, { breathe: 0, blinks: [], expression: 'listening' }), b = osc(t, 0.6); p.face.clock = t; p.head.roll = 6 * osc(t, n); p.head.dy = -1.6 * Math.abs(b); p.body.y = -2 * Math.abs(b); p.body.side = 2.5 * osc(t, n); both(p, [22, -26 + 5 * b, 26]); p.feet.pink.pitch = 9 * Math.max(0, b); return p; }, 2.4, 1, 'Official headphones, nodding to the audio.'],
  proud: [t => { const n = 2.8, p = base(t, n, { blinks: [], expression: 'proud' }); p.face.clock = t; p.head.pitch = -3 + 3 * osc(t, 1.4); p.body.lean = -3; handTo(p, 'pink', [6, 92 + osc(t, n), 45]); p.arms.pink.pole = [1, -0.4, 0]; arm(p, 'cream', [27, -36, -8], { pole: [1, 0, -0.6] }); return p; }, 2.8, 1, 'Paw on the chest, warm nod. For praise.'],
  point: [(t, o) => { const n = 2.4, side = o.side === 'cream' ? 'cream' : 'pink', k = sign(side), p = base(t, n, { blinks: [1.3], expression: o.expression || 'hello' }); arm(p, side, [64 + 2 * osc(t, 1.2), 14 + 3 * osc(t, 1.2), 18], { pole: [0.2, -1, -0.2] }); p.head.yaw = 20 * k; p.head.roll = 3 * k; p.body.side = 2.5 * k; p.face.look = [3 * k, 1]; return p; }, 2.4, 1, 'Shows something beside Bu: { side: "pink" | "cream" }.'],
  nod: [t => { const p = base(t, 1.6, { blinks: [0.3] }); p.head.pitch = 9 * keys(mod(t, 1.6), [[0, 0], [0.2, 1], [0.42, -0.35], [0.64, 1], [0.95, 0]]); p.head.dy -= 0.25 * p.head.pitch; return p; }, 1.6, 1, 'Yes.'],
  shake: [t => { const u = mod(t, 1.8), p = base(t, 1.8, { blinks: [0.2] }), k = smooth(u / 0.2) * (1 - smooth((u - 1.1) / 0.4)); p.head.yaw = 20 * k * sin(u * TAU / 0.6); return p; }, 1.8, 1, 'Gentle no.'],
  turn: [(t, o) => { const n = o.period || 4, p = base(0, 1, { breathe: 0, blinks: [] }); p.yaw = mod(t / n, 1) * 360; return p; }, 4, 1, 'Turntable for design review.'],
};
// The object rests LIFT.reach units in front of Bu until LIFT.at seconds, then travels with the paws.
// handover = from here on the pose draws it instead of the scene, so the paws can close in front of it.
export const LIFT = Object.freeze({ duration: 1.6, at: 0.62, handover: 0.35, reach: 60 });
function pickUp(t, o) {
  const u = clamp(t, 0, LIFT.duration), h = clamp(o.height || 0, 0, 60), prop = o.prop || 'books', w = PROP_GRIP[prop] || PROP_GRIP.star, p = base(0, 3, { breathe: 0, blinks: [], expression: o.expression || 'hello' });
  const down = keys(u, [[0.08, 0], [0.5, 1], [0.7, 1], [1.25, 0]]) * (1 - h / 75), go = smooth((u - 0.08) / 0.42), lift = smooth((u - LIFT.at) / 0.62), strain = keys(u, [[0.62, 0], [0.82, 1], [1.3, 0]]);
  p.yaw = 52; p.body.y = -23 * down - 2 * lift; p.body.lean = 41 * down - 5 * lift; p.body.squash = 1 - 0.05 * down; p.head.pitch = -20 * down - 3 * lift; p.head.dy = 2 * down; p.face.look = [0, -3.5 * go * (1 - lift)]; p.face.blink = blinkAt(u, 9, [0.12, 1.1]);
  const at = [0, lerp(h, 74 + w.y, lift), lerp(LIFT.reach, 52, lift) + 7 * sin(PI * lift)], ends = base(0, 3, { breathe: 0 });
  twoHandsOn(p, at[1] - w.y + w.hand + lerp(prop === 'star' ? -6 : 0, 0, lift), at[2] - 8, w.half * lerp(0.9, 0.72, lift));
  if (go < 1) for (const s of SIDES) p.arms[s].reach = ends.arms[s].reach.map((v, i) => lerp(v, p.arms[s].reach[i], go));
  for (const s of SIDES) { p.ears[s].flex += sign(s) * 3 * strain; p.feet[s].z = s === 'pink' ? 9 * down : -9 * down; }
  if (u >= LIFT.handover || !o.placed) p.props = [{ kind: prop, at, wobble: 1.2 * strain * sin((u - LIFT.at) * 9), ...(o.propOptions || {}) }];
  return p;
}
const PROP_GRIP = { star: { half: 29, hand: -4, y: 0 }, card: { half: 43, hand: -6, y: 0 }, closedBook: { half: 33, hand: -4, y: 0 }, book: { half: 44, hand: -4, y: 0 }, books: { half: 36, hand: 2, y: -10 }, box: { half: 37, hand: 14, y: -8 } };
export const ACTION_INFO = Object.freeze(Object.fromEntries(Object.entries(A).map(([k, [fn, duration, loop, note]]) => [k, Object.freeze({ fn, duration, loop: !!loop, note, travels: ['walk', 'run', 'hop', 'carry', 'climb'].includes(k) })])));
export const BU_ACTIONS = Object.freeze(Object.keys(ACTION_INFO));

// ---- speech shapes. Names follow the usual animation viseme set.
export const VISEMES = Object.freeze({ rest: { open: 0, wide: 0 }, M: { open: 0, wide: -0.2 }, A: { open: 0.95, wide: 0.1 }, E: { open: 0.5, wide: 0.8 }, I: { open: 0.3, wide: 1 }, O: { open: 0.75, wide: -0.7 }, U: { open: 0.42, wide: -1 }, F: { open: 0.14, wide: 0.3 }, L: { open: 0.4, wide: 0.2 }, S: { open: 0.2, wide: 0.7 } });
const BABBLE = ['M', 'A', 'L', 'E', 'S', 'O', 'M', 'I', 'A', 'F', 'U', 'E', 'rest', 'rest', 'L', 'A', 'I', 'M', 'O', 'S'];
function babble(t) { return visemeAt(t, BABBLE.map((v, i) => [i * 0.12, v]), 2.4); }
// track = [[seconds, viseme], ...] sorted by time. Returns { open, wide } with 70 ms blends.
export function visemeAt(t, track, loop = 0) {
  if (loop) t = mod(t, loop); let i = -1; while (i + 1 < track.length && track[i + 1][0] <= t) i++;
  const cur = i < 0 ? VISEMES.rest : VISEMES[track[i][1]]; if (!cur) throw new RangeError('Unknown viseme: ' + track[i][1]);
  const prev = i > 0 ? VISEMES[track[i - 1][1]] : loop ? VISEMES[track[track.length - 1][1]] : VISEMES.rest, k = i < 0 ? 1 : smooth((t - track[i][0]) / 0.07);
  return { open: lerp(prev.open, cur.open, k), wide: lerp(prev.wide, cur.wide, k) };
}
export { add, backOut, DEG, hash, linear, progress };
