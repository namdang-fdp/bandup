// Sampling and drawing. Import from index.mjs, not from here.
import { BU } from './spec.mjs';
import { clamp, DEG, lerp, mod, smooth } from './math.mjs';
import { blendPose, express, restPose, SIDES, sign } from './pose.mjs';
import { projector, solveBu } from './skeleton.mjs';
import { ACTION_INFO, BU_ACTIONS, GAIT, LIFT, STAIRS, visemeAt, VISEMES } from './actions.mjs';
import { paintBu } from './draw.mjs';
import { drawHead } from './head.mjs';
import { drawProp, PROPS, registerProp } from './props.mjs';
import { POSES } from '../poses.generated.mjs';

export const BU_EXPRESSIONS = Object.freeze(Object.keys(POSES));
export const need = (ok, msg) => { if (!ok) throw new RangeError(msg); };
const num = (v, name) => { if (!Number.isFinite(v)) throw new TypeError(name + ' must be a finite number'); return v; };

export function rawPose(action, t, options) {
  const info = ACTION_INFO[action]; need(info, `Unknown action "${action}". Available: ${BU_ACTIONS.join(', ')}`);
  return info.fn(info.loop ? t : clamp(t, 0, info.duration), options);
}
// Ears follow the head with a short springy delay. Computed from the motion at a few earlier moments,
// so there is no state between frames: any time can be drawn on its own.
const KERNEL = Array.from({ length: 9 }, (_, i) => { const a = (i + 0.5) / 30; return Math.exp(-a * 9) * Math.cos(a * 17); });
export function withEarPhysics(sampler, t, strength = 1) {
  const pose = sampler(t); if (strength <= 0) return pose;
  const at = x => { const p = sampler(x), J = solveBu(p); return [J.head[1] + p.lift, (J.headRoll) * 1.1, J.head[2]]; };
  let prev = at(t), vy = 0, vr = 0, vz = 0;
  KERNEL.forEach((w, i) => { const q = at(t - (i + 1) / 30); vy += w * (prev[0] - q[0]); vr += w * (prev[1] - q[1]); vz += w * (prev[2] - q[2]); prev = q; });
  const p = { ...pose, ears: { ...pose.ears } }, lag = clamp(vy * 0.62 * strength, -26, 26), roll = clamp(-vr * 0.8 * strength, -20, 20);
  for (const s of SIDES) p.ears[s] = { ...pose.ears[s], flex: pose.ears[s].flex + sign(s) * lag + roll, sweep: pose.ears[s].sweep - clamp(vz * 0.7 * strength, -18, 18) - Math.abs(lag) * 0.35 };
  return p;
}
// Pose of an action at a time. Options go to the action (distance, prop, seat, ...).
export function samplePose(action = 'idle', t = 0, options = {}) {
  num(t, 't'); const o = { ...options };
  const s = x => { const oo = { ...o }; if (o.distance !== undefined && x !== t) { const g = GAIT[action]; if (g) oo.distance = o.distance + (x - t) * (o.speed ?? g.stride / g.cycle); } if (o.progress !== undefined && x !== t) oo.progress = o.progress + (x - t) * 2 / STAIRS.cycle; return rawPose(action, x, oo); };
  let p = withEarPhysics(s, t, o.earPhysics ?? 1);
  if (o.expression && p.face.expression !== o.expression) { p = structuredCloneSafe(p); need(BU_EXPRESSIONS.includes(o.expression), `Unknown expression "${o.expression}". Available: ${BU_EXPRESSIONS.join(', ')}`); const m = p.face.mouth; express(p, o.expression); p.face.mouth = m; }
  if (o.yaw !== undefined) p = { ...p, yaw: num(o.yaw, 'yaw') };
  return p;
}
const structuredCloneSafe = v => JSON.parse(JSON.stringify(v));
// Bounded manual overrides on top of an action.
const LIMITS = { headYaw: [-80, 80], headPitch: [-20, 20], headRoll: [-25, 25], earCream: [-45, 45], earPink: [-45, 45], blink: [0, 1], lookX: [-5, 5], lookY: [-4, 4], mouthOpen: [0, 1], mouthWide: [-1, 1], lean: [-20, 25], side: [-15, 15], lift: [0, 400], squash: [0.8, 1.2] };
export const BU_CONTROLS = Object.freeze(Object.fromEntries(Object.entries(LIMITS).map(([k, v]) => [k, Object.freeze([...v])])));
export function applyControls(pose, c) {
  const p = structuredCloneSafe(pose);
  for (const [k, raw] of Object.entries(c)) {
    if (!Object.hasOwn(LIMITS, k) || !Number.isFinite(raw)) throw new TypeError(`Invalid control: ${k}. Allowed: ${Object.keys(LIMITS).join(', ')}`);
    const v = clamp(raw, ...LIMITS[k]);
    if (k === 'headYaw') p.head.yaw = v; else if (k === 'headPitch') p.head.pitch = v; else if (k === 'headRoll') p.head.roll = v; else if (k === 'earCream') p.ears.cream.flex = v; else if (k === 'earPink') p.ears.pink.flex = v;
    else if (k === 'blink') p.face.blink = v; else if (k === 'lookX') p.face.look[0] = v; else if (k === 'lookY') p.face.look[1] = v; else if (k === 'mouthOpen') p.face.mouth = { wide: 0, ...p.face.mouth, open: v }; else if (k === 'mouthWide') p.face.mouth = { open: 0, ...p.face.mouth, wide: v };
    else if (k === 'lean') p.body.lean = v; else if (k === 'side') p.body.side = v; else if (k === 'lift') p.lift = v; else p.body.squash = v;
  }
  return p;
}
// Draw any pose. (x, y) = the ground point under Bu in canvas pixels, scale = pixels per unit
// (Bu is 350 units tall, so scale 2 = 700 px). Returns useful points in canvas pixels.
function sameSizeCanvas(ctx) {
  const { width: w, height: h } = ctx.canvas || {}; if (!(w > 0 && h > 0)) return null;
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  if (typeof document !== 'undefined') return Object.assign(document.createElement('canvas'), { width: w, height: h });
  try { const c = new ctx.canvas.constructor(w, h); return c.getContext('2d') ? c : null; } catch { return null; }
}
export function drawPose(ctx, pose, { x = 0, y = 0, scale = 1, opacity = 1, shadow = 0.16, hide = null } = {}) {
  need(ctx && typeof ctx.save === 'function', 'ctx must be a canvas 2D context');
  num(x, 'x'); num(y, 'y'); num(opacity, 'opacity'); need(Number.isFinite(scale) && scale > 0, 'scale must be > 0');
  const paint = c => { c.save(); try { c.translate(x, y); c.scale(scale, scale); return paintBu(c, pose, { shadow, hide }); } finally { c.restore(); } };
  const layer = opacity < 1 ? sameSizeCanvas(ctx) : null; let J;
  if (layer) {                                                       // fade Bu as one picture, not shape by shape
    const c = layer.getContext('2d'); c.setTransform(ctx.getTransform()); J = paint(c);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha *= clamp(opacity); ctx.drawImage(layer, 0, 0); ctx.restore();
  } else { ctx.save(); ctx.globalAlpha *= clamp(opacity); try { J = paint(ctx); } finally { ctx.restore(); } }
  const pr = projector(pose.yaw), at = p => { const q = pr(p); return { x: x + q.x * scale, y: y + (q.y - pose.lift) * scale }; };
  return { pose, joints: J, points: { head: at(J.head), headTop: at([J.head[0], J.head[1] + 70, J.head[2]]), chest: at(J.chest), creamPaw: at(J.arms.cream.end), pinkPaw: at(J.arms.pink.end), creamFoot: at(J.legs.cream.foot.center), pinkFoot: at(J.legs.pink.foot.center) } };
}
export function drawBuFull(ctx, { x, y, scale, opacity, shadow, hide, action = 'idle', t = 0, controls = null, ...options } = {}) {
  let pose = samplePose(action, t, options); if (controls) pose = applyControls(pose, controls);
  return drawPose(ctx, pose, { x, y, scale, opacity, shadow, hide });
}
// Head only, any angle, centred on (x, y): avatars, bubbles, close-ups.
export function drawBuHead(ctx, { x = 0, y = 0, scale = 1, expression = 'hello', yaw = 0, pitch = 0, roll = 0, blink = 0, mouth = null, deco = 1, t = 0 } = {}) {
  need(BU_EXPRESSIONS.includes(expression), `Unknown expression "${expression}"`); const p = express(restPose(), expression, { deco });
  ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale); drawHead(ctx, { yaw, roll, pitch, ears: p.ears, face: { ...p.face, blink, mouth, clock: t } }); ctx.restore();
}
// Stairs that match the climb action. (x, y) = where Bu stands before the first step, same scale as Bu.
export function drawStairs(ctx, { x = 0, y = 0, scale = 1, steps = 8, yaw = 60, colors = ['#ffe7f0', '#f2a3c0'], landing = 120 } = {}) {
  const run = STAIRS.run * Math.sin(yaw * DEG), n = steps; ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale); ctx.lineJoin = 'round';
  const x0 = run * (1.72 - 0.5) - run * 0.98; ctx.beginPath(); ctx.moveTo(x0, 0); for (let i = 1; i <= n; i++) { ctx.lineTo(x0 + (i - 1) * run, -i * STAIRS.rise); ctx.lineTo(x0 + (i === n ? n - 1 + landing / run : i) * run, -i * STAIRS.rise); } ctx.lineTo(x0 + (n - 1) * run + landing, 0); ctx.closePath();
  ctx.fillStyle = colors[0]; ctx.fill(); ctx.save(); ctx.clip(); ctx.fillStyle = colors[1]; for (let i = 1; i <= n; i++) ctx.fillRect(x0 + (i - 1) * run, -i * STAIRS.rise, i === n ? landing : run, 9); ctx.restore(); ctx.strokeStyle = BU.palette.plum; ctx.lineWidth = 8; ctx.stroke(); ctx.restore();
}
export { ACTION_INFO, blendPose, BU, BU_ACTIONS, drawProp, express, GAIT, lerp, LIFT, mod, PROPS, registerProp, restPose, SIDES, smooth, solveBu, STAIRS, visemeAt, VISEMES };
