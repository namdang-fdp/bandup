// Small pure helpers. No state, no randomness: everything is a function of its arguments.
export const PI = Math.PI;
export const TAU = PI * 2;
export const DEG = PI / 180;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, k) => a + (b - a) * k;
export const mod = (v, n) => ((v % n) + n) % n;
export const smooth = k => { k = clamp(k); return k * k * (3 - 2 * k); };
export const easeOut = k => 1 - Math.pow(1 - clamp(k), 3);
export const easeIn = k => Math.pow(clamp(k), 3);
export const backOut = (k, c = 1.7) => { k = clamp(k); return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };
export const linear = k => clamp(k);
export const progress = (t, a, b) => clamp((t - a) / (b - a));
// Repeatable pseudo random number in 0..1 from an integer or float seed.
export const hash = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
// Smooth keyframes: keys = [[time, value, easing?], ...]; value may be a number or an array.
export function keys(t, list) {
  if (t <= list[0][0]) return list[0][1];
  for (let i = 1; i < list.length; i++) if (t < list[i][0]) {
    const a = list[i - 1], b = list[i], k = (b[2] || smooth)((t - a[0]) / (b[0] - a[0]));
    return Array.isArray(a[1]) ? a[1].map((v, j) => lerp(v, b[1][j], k)) : lerp(a[1], b[1], k);
  }
  return list[list.length - 1][1];
}
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const len = a => Math.hypot(a[0], a[1], a[2]);
export const norm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const mix3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
// Rotate "up" towards the face (+z). Degrees.
export const pitchBy = (p, d) => { const c = Math.cos(d * DEG), s = Math.sin(d * DEG); return [p[0], p[1] * c - p[2] * s, p[1] * s + p[2] * c]; };
// Rotate "up" towards the pink side (+x). Degrees.
export const rollBy = (p, d) => { const c = Math.cos(d * DEG), s = Math.sin(d * DEG); return [p[0] * c + p[1] * s, -p[0] * s + p[1] * c, p[2]]; };
// Turn the face (+z) towards the pink side (+x). Degrees.
export const yawBy = (p, d) => { const c = Math.cos(d * DEG), s = Math.sin(d * DEG); return [p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c]; };
// Interpolate two vectors along an arc (direction and length separately), so limbs swing instead of shrinking.
export function arcMix(a, b, k) {
  const la = len(a), lb = len(b);
  if (la < 1e-6 || lb < 1e-6) return mix3(a, b, k);
  const ua = mul(a, 1 / la), ub = mul(b, 1 / lb), c = clamp(dot(ua, ub), -1, 1), w = Math.acos(c);
  if (w < 1e-3 || w > PI - 0.05) return mix3(a, b, k);
  const s = Math.sin(w), d = add(mul(ua, Math.sin((1 - k) * w) / s), mul(ub, Math.sin(k * w) / s));
  return mul(d, lerp(la, lb, k));
}
// Two-bone IK in 3D. Returns joint and end; the end is pulled back when out of reach, so bones never
// stretch and never detach. pole = direction the joint should point to.
export function twoBone(root, target, l1, l2, pole) {
  let d = sub(target, root), n = len(d);
  const max = (l1 + l2) * 0.9995, min = Math.abs(l1 - l2) + 1e-3;
  const dir = n < 1e-6 ? [0, -1, 0] : mul(d, 1 / n);
  const over = Math.max(0, n - max);
  n = clamp(n, min, max);
  const a = (l1 * l1 - l2 * l2 + n * n) / (2 * n), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  let p = sub(pole, mul(dir, dot(pole, dir)));
  p = len(p) < 1e-5 ? [0, 0, 1] : norm(p);
  return { joint: add(add(root, mul(dir, a)), mul(p, h)), end: add(root, mul(dir, n)), over };
}
