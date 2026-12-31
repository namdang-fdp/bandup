// Bu's head for any viewing angle. At yaw 0 it draws the untouched official SVG shapes; for other
// angles the same shapes slide around the head like stickers on a ball. No face is ever redrawn.
import { POSES } from '../poses.generated.mjs';
import { drawOfficialShape } from '../rig.mjs';
import { BU } from './spec.mjs';
import { clamp, DEG, lerp, mod, PI, smooth, TAU } from './math.mjs';

// Index of each facial part inside the official face list (see poses.generated.mjs).
export const FACE_PARTS = Object.freeze({
  hello: { eyeL: [3, 4], eyeR: [5, 6], nose: [7], mouth: [8] },
  happy: { eyeL: [3], eyeR: [4], nose: [5], mouth: [6, 7] },
  celebrate: { eyeL: [3], eyeR: [4], nose: [5], mouth: [6, 7] },
  proud: { eyeL: [3], eyeR: [4], nose: [5], mouth: [6], deco: [7, 8] },
  thinking: { eyeL: [3, 4], eyeR: [5, 6], nose: [7], mouth: [8], deco: [9] },
  wow: { eyeL: [3, 4], eyeR: [5, 6], nose: [7], mouth: [8] },
  sad: { eyeL: [3, 4], eyeR: [5, 6], browL: [7], browR: [8], nose: [9], mouth: [10], tear: [11] },
  sleepy: { eyeL: [3], eyeR: [4], nose: [5], mouth: [6], deco: [7] },
  listening: { eyeL: [3], eyeR: [4], nose: [5], mouth: [6], band: [7, 8], cups: [9, 10], deco: [11, 12, 13] },
  writing: { eyeL: [3, 5], eyeR: [4, 6], nose: [7], mouth: [8, 9] },
});
const EYE = { hello: [104, 152, 166], happy: [104, 152, 164], celebrate: [104, 152, 164], proud: [104, 152, 168], thinking: [100, 148, 160], wow: [104, 152, 164], sad: [104, 152, 170], sleepy: [104, 152, 170], listening: [104, 152, 168], writing: [105, 153, 172] };
const OPEN_EYES = new Set(['hello', 'thinking', 'wow', 'sad', 'writing']);
const P = BU.palette;

// Turn of the facial features for a given turn of the head. Slightly less than the true angle near
// profile, so the near eye, nose and mouth stay readable (the usual cartoon cheat).
export function featureYaw(deg) {
  const d = mod(deg + 180, 360) - 180, a = Math.abs(d), s = Math.sign(d) || 1;
  return s * (a <= 90 ? a - 34 * smooth((a - 25) / 65) : lerp(56, 180, Math.pow((a - 90) / 90, 0.8)));
}
// Head outline control points around the centre (y down): front = official path, side = our profile.
const FRONT = [[-80, 3], [-80, -51], [-46, -69], [0, -69], [46, -69], [80, -51], [80, 3], [80, 47], [46, 69], [0, 69], [-46, 69], [-80, 47], [-80, 3]];
const SIDE = [[-72, -3], [-72, -51], [-42, -69], [-2, -69], [42, -69], [71, -49], [75, 6], [79, 44], [46, 69], [3, 69], [-43, 69], [-72, 45], [-72, -3]];
export function headOutline(yaw) {
  const s = Math.sin(yaw * DEG), k = Math.pow(Math.abs(s), 1.4), f = s < 0 ? -1 : 1;
  if (k < 1e-6) return FRONT;
  const side = f > 0 ? SIDE : [6, 5, 4, 3, 2, 1, 0, 11, 10, 9, 8, 7, 6].map(i => [-SIDE[i][0], SIDE[i][1]]);
  return FRONT.map((p, i) => [lerp(p[0], side[i][0], k), lerp(p[1], side[i][1], k)]);
}
function traceHead(ctx, pts) {
  ctx.beginPath(); ctx.moveTo(128 + pts[0][0], 169 + pts[0][1]);
  for (let i = 1; i < 13; i += 3) ctx.bezierCurveTo(...[0, 1, 2].flatMap(j => [128 + pts[i + j][0], 169 + pts[i + j][1]]));
  ctx.closePath();
}
// Where a point of the official face lands after turning: x, horizontal squeeze, visible?
function place(svgX, fy, R = 80) {
  const a = Math.asin(clamp((svgX - 128) / R, -0.98, 0.98)), b = a + fy * DEG, c = Math.cos(b);
  return { x: 128 + R * Math.sin(b), sx: fy === 0 ? 1 : c / Math.cos(a), visible: c > 0.03 };
}
function part(ctx, face, ids, cx, cy, fy, { sx = 1, sy = 1, dx = 0, dy = 0, R = 80, min = 0 } = {}) {
  if (!ids) return;
  const q = place(cx, fy, R); if (!q.visible) return;
  const w = (fy === 0 ? 1 : Math.max(min, q.sx * smooth(q.sx * 2.6))) * sx; if (w < 0.03) return;
  ctx.save(); ctx.translate(q.x + dx, cy + dy); ctx.scale(w, sy); ctx.translate(-cx, -cy);
  for (const i of ids) drawOfficialShape(ctx, face[i]);
  ctx.restore();
}
// Open mouth for speech. open 0..1, wide -1 (round "oo") .. 1 (spread "ee"). Same construction as the
// official happy mouth: flat top, round bottom, blush tongue.
function talkMouth(ctx, face, m, fy) {
  const open = clamp(m.open), wide = clamp(m.wide || 0, -1, 1);
  if (open < 0.1) { part(ctx, POSES.hello.face, FACE_PARTS.hello.mouth, 128, 198, fy, { R: 80, min: 0.5, sx: 1 + wide * 0.12 }); return; }
  const q = place(128, fy, 80); if (!q.visible) return;
  const round = clamp(-wide), w = lerp(15 + 4 * Math.max(0, wide), 8.5, round), h = lerp(5, 27, open), top = round * h * 0.42, y = 193 + top * 0.6;
  ctx.save(); ctx.translate(q.x, y); ctx.scale(Math.max(0.5, q.sx), 1);
  ctx.beginPath(); ctx.moveTo(-w, 0); ctx.bezierCurveTo(-w, -top * 1.3, w, -top * 1.3, w, 0); ctx.bezierCurveTo(w * 0.92, h * 0.92, -w * 0.92, h * 0.92, -w, 0); ctx.closePath();
  ctx.fillStyle = ctx.strokeStyle = P.plum; ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.fill(); ctx.stroke();
  if (h > 9) { ctx.clip(); ctx.beginPath(); ctx.ellipse(0, h * 0.72, w * 0.62, h * 0.3, 0, 0, TAU); ctx.fillStyle = P.blush; ctx.fill(); }
  ctx.restore();
}
// Ear as a poly-line with rounded bends. Returns points in SVG head space plus running length.
export function earPoints(e, round, yaw) {
  const s = Math.sin(yaw * DEG), c = Math.cos(yaw * DEG), side = Math.abs(s);
  const dir = (splay, pitch) => { const a = splay * DEG, b = pitch * DEG; return [(Math.sin(a) * Math.cos(b)) * c + Math.sin(b) * s, Math.cos(a) * Math.cos(b)]; };
  // side sweep only exists off-axis, so front views stay exactly official
  const p1 = e.sweep * 0.55 + e.s1 * side, p2 = e.sweep * 1.25 + e.s2 * side, f = e.flex;
  const d1 = dir(e.a1 + f * 0.35, p1), d2 = dir(e.a2 + f * 1.1, p2);
  const base = [128 + e.bx * c - 2 * s, 169 - e.by], mid = [base[0] + d1[0] * e.l1, base[1] - d1[1] * e.l1], tip = [mid[0] + d2[0] * e.l2, mid[1] - d2[1] * e.l2];
  const r = clamp(Math.max(round, side, Math.min(1, (Math.abs(f) + Math.abs(e.sweep)) / 6)));
  if (r < 1e-3) return [base, mid, tip];
  const q = 0.8 * r, A = [lerp(mid[0], base[0], q), lerp(mid[1], base[1], q)], B = [lerp(mid[0], tip[0], q), lerp(mid[1], tip[1], q)], out = [base];
  for (let i = 0; i <= 10; i++) { const t = i / 10, u = 1 - t; out.push([u * u * A[0] + 2 * u * t * mid[0] + t * t * B[0], u * u * A[1] + 2 * u * t * mid[1] + t * t * B[1]]); }
  out.push(tip); return out;
}
function cutLine(pts, from, to) {
  const out = []; let n = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1e-6) continue;
    const at = d => [lerp(a[0], b[0], (d - n) / l), lerp(a[1], b[1], (d - n) / l)];
    if (from >= n && from <= n + l) out.push(at(from)); else if (n > from && n < to && out.length) out.push(a);
    if (to > n && to <= n + l) { out.push(at(to)); break; }
    n += l;
  }
  return out;
}
const poly = (ctx, pts) => { ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); };
function drawEar(ctx, side, e, round, yaw) {
  const pts = earPoints(e, round, yaw), s = Math.abs(Math.sin(yaw * DEG)), c = Math.cos(yaw * DEG), w = lerp(1, 0.86, s);
  ctx.lineCap = ctx.lineJoin = 'round';
  poly(ctx, pts); ctx.strokeStyle = P.plum; ctx.lineWidth = 31 * w + 18; ctx.stroke();
  poly(ctx, pts); ctx.strokeStyle = side === 'pink' ? P.pink : P.cream; ctx.lineWidth = 31 * w; ctx.stroke();
  if (side === 'cream' && c > 0.06) {
    const inner = cutLine(pts, e.i0, e.i1); if (inner.length < 2) return;
    poly(ctx, inner); ctx.strokeStyle = P.pale; ctx.lineWidth = 15 * Math.pow(c, 0.7); ctx.stroke();
  }
}
// Floating extras of an expression: sparkles, question mark, zzz, music note, confetti.
function drawDeco(ctx, name, k, clock) {
  if (k <= 0.01) return;
  const data = POSES[name], ids = FACE_PARTS[name].deco || [];
  const items = name === 'celebrate' ? data.decorations : name === 'hello' ? [] : ids.map(i => data.face[i]);
  const one = (node, cx, cy, sc, rot, dy, al = 1) => { ctx.save(); ctx.globalAlpha *= clamp(k) * al; ctx.translate(cx, cy + dy); ctx.rotate(rot); ctx.scale(sc * k, sc * k); ctx.translate(-cx, -cy); (Array.isArray(node) ? node : [node]).forEach(n => drawOfficialShape(ctx, n)); ctx.restore(); };
  if (name === 'celebrate') {
    const c = [[30, 60], [228, 70], [214, 30], [32, 127], [226, 127], [44, 31], [114, 15]];
    items.forEach((n, i) => one(n, ...c[i], 1 + 0.16 * Math.sin(clock * 6 + i * 2.1), 0.22 * Math.sin(clock * 3.4 + i * 1.7), 3 * Math.sin(clock * 4 + i)));
  } else if (name === 'sleepy') {
    items[0].a.d.split(/(?<=Z) /).forEach((d, i) => { const c = [[204, 88], [226, 60], [240, 38]][i], q = mod(clock * 0.55 - i * 0.22, 1); one({ ...items[0], a: { ...items[0].a, d } }, ...c, lerp(0.82, 1.08, q), 0.12 * Math.sin(clock * 1.6 + i), -4 * q, clamp(1.35 - Math.abs(q - 0.5) * 1.5)); });
  } else if (name === 'thinking') one(items[0], 225, 79, 1 + 0.05 * Math.sin(clock * 3), 0.12 * Math.sin(clock * 2.1), 3 * Math.sin(clock * 2.6));
  else if (name === 'listening') one(items, 228, 78, 1 + 0.06 * Math.sin(clock * 6.3), 0.1 * Math.sin(clock * 3.1), 4 * Math.sin(clock * 3.1));
  else if (name === 'proud') { const c = [[214, 100], [36, 110]]; items.forEach((n, i) => one(n, ...c[i], 1 + 0.14 * Math.sin(clock * 3.6 + i * 2), 0.15 * Math.sin(clock * 2.2 + i), 0)); }
}
function headphones(ctx, face, yaw, near) {
  const ids = FACE_PARTS.listening, c = Math.cos(yaw * DEG), s = Math.sin(yaw * DEG);
  for (const [i, x] of [[0, 51], [1, 205]]) {
    const d = -(x - 128) * s; if ((d >= -4) !== near) continue;
    const cx = 128 + (x - 128) * c * lerp(1, 0.95, Math.abs(s)), w = lerp(1, 1.4, Math.abs(s));
    ctx.save(); ctx.translate(cx, 0); ctx.scale(w, 1); ctx.translate(-x, 0); drawOfficialShape(ctx, face[ids.cups[i]]); ctx.restore();
  }
}
// Draw the whole head around its centre (0, 0) in units, y down.
// h: { yaw, roll, pitch, face, ears }
export function drawHead(ctx, h) {
  const f = h.face, name = f.expression, data = POSES[name], face = data.face, ids = FACE_PARTS[name];
  const yaw = mod(h.yaw + 180, 360) - 180, fy = featureYaw(yaw), front = Math.cos(yaw * DEG), dy = -h.pitch * 0.85 * Math.max(0, front) * -1;
  ctx.save();
  ctx.rotate(h.roll * DEG); ctx.translate(-128, -169);
  if (name === 'celebrate') drawDeco(ctx, name, f.deco, f.clock || 0);
  const order = Math.sin(yaw * DEG) >= -1e-9 ? ['pink', 'cream'] : ['cream', 'pink'];
  // official stacking at yaw 0 is cream first, then pink; they never overlap there
  for (const side of order) drawEar(ctx, side, h.ears[side], h.ears.round, yaw);
  // during a blend the headphones lift off and fade, like every other change they never pop
  const worn = fn => { const k = f.morph || 0; ctx.save(); ctx.globalAlpha *= 1 - k; ctx.translate(0, -26 * k); fn(); ctx.restore(); };
  if (name === 'listening') worn(() => headphones(ctx, face, yaw, false));
  const pts = headOutline(yaw);
  traceHead(ctx, pts); ctx.fillStyle = P.cream; ctx.fill();
  ctx.save(); if (fy !== 0) { traceHead(ctx, pts); ctx.clip(); }
  part(ctx, face, [1], 80, 190, fy, { dy }); part(ctx, face, [2], 176, 190, fy, { dy });
  const open = OPEN_EYES.has(name), sy = open ? 1 - 0.7 * clamp(f.blink) : 1, [ex, ex2, ey] = EYE[name];
  const look = open ? f.look : [f.look[0] * 0.4, f.look[1] * 0.4], g = { dx: look[0], dy: dy - look[1], sy, R: 75 };
  part(ctx, face, ids.eyeL, ex, ey, fy, g); part(ctx, face, ids.eyeR, ex2, ey, fy, g);
  part(ctx, face, ids.browL, 102, 152, fy, { dy }); part(ctx, face, ids.browR, 154, 152, fy, { dy });
  part(ctx, face, ids.tear, 166, 188, fy, { dy: dy + (f.tear || 0) });
  ctx.restore();
  traceHead(ctx, pts); ctx.strokeStyle = P.plum; ctx.lineWidth = 9; ctx.lineJoin = 'round'; ctx.stroke();
  // the muzzle may touch the outline in profile, so it is drawn on top. Official stacking: nose, then mouth
  part(ctx, face, ids.nose, 128, 189, fy, { dy: dy * 1.15, R: 85, min: 0.62 });
  const m = 1 - 0.75 * (f.morph || 0);
  if (f.mouth) { ctx.save(); ctx.translate(0, dy * 1.15); talkMouth(ctx, face, f.mouth, fy); ctx.restore(); }
  else part(ctx, face, ids.mouth, 128, 199, fy, { dy: dy * 1.15, sy: m, R: 80, min: 0.5 });
  if (name === 'listening') worn(() => {
    if (Math.abs(yaw) < 1e-6) for (const i of ids.band) drawOfficialShape(ctx, face[i]);
    else { const w = Math.max(0.1, Math.abs(front)); ctx.lineCap = 'round'; for (const [c, lw] of [[P.plum, 16], [P.pink, 6]]) { ctx.beginPath(); ctx.moveTo(128 - 70 * w, 168); ctx.quadraticCurveTo(128 - 70 * w, 92, 128, 92); ctx.quadraticCurveTo(128 + 70 * w, 92, 128 + 70 * w, 168); ctx.strokeStyle = c; ctx.lineWidth = lw; ctx.stroke(); } }
    headphones(ctx, face, yaw, true);
  });
  if (name !== 'celebrate') drawDeco(ctx, name, f.deco, f.clock || 0);
  ctx.restore();
}
export { PI };
