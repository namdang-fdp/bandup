// Pose -> picture. Works on any CanvasRenderingContext2D (browser, Cartoon Cast Studio, native canvas).
import { BU } from './spec.mjs';
import { clamp, DEG, lerp, norm, smooth, sub, TAU } from './math.mjs';
import { SIDES } from './pose.mjs';
import { projectEllipsoid, projector, solveBu } from './skeleton.mjs';
import { drawHead } from './head.mjs';
import { drawProp } from './props.mjs';
const P = BU.palette;

function limbPath(ctx, a, m, b) {
  const l1 = Math.hypot(m.x - a.x, m.y - a.y), l2 = Math.hypot(b.x - m.x, b.y - m.y), q = 0.8;
  ctx.beginPath(); ctx.moveTo(a.x, a.y);
  if (l1 > 1 && l2 > 1) { ctx.lineTo(lerp(m.x, a.x, q), lerp(m.y, a.y, q)); ctx.quadraticCurveTo(m.x, m.y, lerp(m.x, b.x, q), lerp(m.y, b.y, q)); }
  ctx.lineTo(b.x, b.y);
}
// Centre line of a limb as points, with the same rounded bend as limbPath.
function limbPoints(a, m, b) {
  const q = 0.8, A = { x: lerp(m.x, a.x, q), y: lerp(m.y, a.y, q) }, B = { x: lerp(m.x, b.x, q), y: lerp(m.y, b.y, q) }, pts = [];
  for (let i = 0; i < 4; i++) pts.push({ x: lerp(a.x, A.x, i / 4), y: lerp(a.y, A.y, i / 4) });
  for (let i = 0; i <= 28; i++) { const t = i / 28, u = 1 - t; pts.push({ x: u * u * A.x + 2 * u * t * m.x + t * t * B.x, y: u * u * A.y + 2 * u * t * m.y + t * t * B.y }); }
  for (let i = 1; i <= 4; i++) pts.push({ x: lerp(B.x, b.x, i / 4), y: lerp(B.y, b.y, i / 4) });
  return pts.filter((p, i) => !i || Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y) > 1e-4);
}
// Both edges of a limb as open strokes with round ends, wherever hide(point) is false.
function strokeLimbEdges(ctx, a, m, b, r, hide) {
  const c = limbPoints(a, m, b); if (c.length < 2) return;
  const t0 = Math.atan2(c[1].y - c[0].y, c[1].x - c[0].x);
  for (const k of [-1, 1]) {
    const e = []; for (let i = 0; i <= 8; i++) { const g = t0 + Math.PI - k * -Math.PI / 2 * (i / 8); e.push({ x: a.x + Math.cos(g) * r, y: a.y + Math.sin(g) * r }); }
    for (let i = 1; i < c.length; i++) { const p = c[i - 1], n = c[i], l = Math.hypot(n.x - p.x, n.y - p.y), nx = (n.y - p.y) / l * r * k, ny = -(n.x - p.x) / l * r * k; e.push({ x: p.x + nx, y: p.y + ny }, { x: n.x + nx, y: n.y + ny }); }
    const runs = []; let run = null, prev = null;
    for (const p of e) {
      if (hide(p)) run = null;
      else if (run) run.push(p);
      else { let from = p; if (prev) { let lo = prev, hi = p; for (let j = 0; j < 8; j++) { const mid = { x: (lo.x + hi.x) / 2, y: (lo.y + hi.y) / 2 }; if (hide(mid)) lo = mid; else hi = mid; } from = hi; } runs.push(run = [from, p]); }
      prev = p;
    }
    ctx.beginPath();
    for (const l of runs) { let len = 0; for (let i = 1; i < l.length; i++) len += Math.hypot(l[i].x - l[i - 1].x, l[i].y - l[i - 1].y); if (len > 9) l.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](p.x, p.y)); }   // no specks
    ctx.stroke();
  }
}
const oval = (ctx, c, e, grow = 0) => { ctx.beginPath(); ctx.ellipse(c.x, c.y, Math.max(0.5, e.rx + grow), Math.max(0.5, e.ry + grow), e.a, 0, TAU); };
// Torso = hull of the pelvis and chest balls. Trace only; the caller fills, strokes or clips.
function traceTorso(ctx, J, pr, grow = 0) {
  const a = pr(J.pelvis), b = pr(J.chest), kx = J.wide, ky = J.squash, R = J.spec.torso.pelvisR + grow, r = J.spec.torso.chestR + grow;
  const ax = a.x / kx, ay = a.y / ky, bx = b.x / kx, by = b.y / ky, d = Math.hypot(bx - ax, by - ay) || 1, f = Math.atan2(by - ay, bx - ax), w = Math.acos(clamp((R - r) / d, -1, 1));
  ctx.save(); ctx.scale(kx, ky); ctx.beginPath(); ctx.arc(ax, ay, R, f + w, f - w + TAU); ctx.arc(bx, by, r, f - w, f + w); ctx.closePath(); ctx.restore();
}
// Pale tummy, the same tint as the inside of the cream ear. Caller clips to the torso.
function drawTummy(ctx, J, pr) {
  const front = pr([0, 0, 1]).d; if (front < 0.05) return;
  const f = pr([J.pelvis[0], J.pelvis[1] + 9, J.pelvis[2] + J.spec.torso.pelvisR * 0.92]);
  ctx.beginPath(); ctx.ellipse(f.x, f.y, 23 * J.wide * lerp(0.3, 1, front), 20 * J.squash, 0, 0, TAU); ctx.fillStyle = P.pale; ctx.fill();
}
// Signed distance to the torso outline (negative inside), used to open limbs into the body.
function torsoDistance(J, pr) {
  const a = pr(J.pelvis), b = pr(J.chest), kx = J.wide, ky = J.squash, R = J.spec.torso.pelvisR, r = J.spec.torso.chestR, ax = a.x / kx, ay = a.y / ky, bx = b.x / kx - ax, by = b.y / ky - ay, h = Math.hypot(bx, by) || 1, q = (R - r) / h, w = Math.sqrt(Math.max(0, 1 - q * q));
  return p => { const x = p.x / kx - ax, y = p.y / ky - ay, v = (x * bx + y * by) / h, u = Math.abs(x * by - y * bx) / h, k = -q * u + w * v; if (k < 0) return Math.hypot(u, v) - R; if (k > w * h) return Math.hypot(u, v - h) - r; return u * w + v * q - R; };
}
// A limb that grows out of the torso is drawn in two passes, so body and limb share one contour:
// 1. joinLimb: its full outline, painted out again wherever that lies inside the torso close to the root.
// 2. drawLimb: colour, paw or foot, and the edges that cross the body, with round ends. R = 0: no join, plain limb.
function stroked(ctx, pr, L) { const a = pr(L.root), m = pr(L.joint), b = pr(L.end); ctx.lineCap = ctx.lineJoin = 'round'; return { a, m, b, limb(color, w) { limbPath(ctx, a, m, b); ctx.strokeStyle = color; ctx.lineWidth = w; ctx.stroke(); } }; }
function joinLimb(ctx, J, pr, L, r, R) {
  const { a, limb } = stroked(ctx, pr, L), lw = BU.outline.limb; limb(P.plum, 2 * r + lw); limb(P.cream, 2 * r - lw);
  ctx.save(); ctx.beginPath(); ctx.arc(a.x, a.y, R + lw, 0, TAU); ctx.clip(); traceTorso(ctx, J, pr, -BU.outline.body / 2); ctx.clip(); limb(P.cream, 2 * r + lw + 1.5); ctx.restore();
}
function drawLimb(ctx, J, pr, L, r, end, { R = 0, details = null, head = null } = {}) {
  const { a, m, b, limb } = stroked(ctx, pr, L), lw = BU.outline.limb, inset = -BU.outline.body / 2;
  if (R > 0) {
    const d = torsoDistance(J, pr), under = p => head && Math.hypot((p.x - head.x) / (BU.head.half[0] + 4), (p.y - head.y) / (BU.head.half[1] + 4)) < 1;
    limb(P.cream, 2 * r - lw); ctx.strokeStyle = P.plum; ctx.lineWidth = lw;
    strokeLimbEdges(ctx, a, m, b, r, p => { const q = Math.hypot(p.x - a.x, p.y - a.y); return (q < R && d(p) < inset + lw / 2) || (q < R + 8 && under(p)); });
  } else limb(P.plum, 2 * r + lw);
  oval(ctx, end.c, end.e, lw / 2); ctx.fillStyle = P.plum; ctx.fill();
  limb(P.cream, 2 * r - lw); oval(ctx, end.c, end.e, -lw / 2); ctx.fillStyle = P.cream; ctx.fill();
  if (details) details();
}
function pawShape(J, L, pr) {
  const m = pr(L.joint), b = pr(L.end), up = Math.hypot(b.x - m.x, b.y - m.y) < 3 ? -Math.PI / 2 : Math.atan2(b.y - m.y, b.x - m.x);
  return { c: { x: b.x, y: b.y }, e: { rx: J.spec.paw.half[0], ry: J.spec.paw.half[1], a: up + Math.PI / 2 }, up: up + Math.PI / 2 };
}
// Official paw pads; "up" points to the finger tips. Grip shows two finger creases instead.
function pawDetails(ctx, paw, A) {
  ctx.save(); ctx.translate(paw.c.x, paw.c.y); ctx.rotate(paw.up);
  const k = clamp(A.palm), g = clamp(A.grip);
  if (k > 0.03) { ctx.save(); ctx.scale(k, k); ctx.fillStyle = P.blush; ctx.beginPath(); ctx.ellipse(0, 2.8, 8, 6.5, 0, 0, TAU); ctx.fill(); for (const x of [-7.2, 0, 7.2]) { ctx.beginPath(); ctx.arc(x, -8, 3, 0, TAU); ctx.fill(); } ctx.restore(); }
  if (g > 0.03) { ctx.strokeStyle = P.plum; ctx.lineWidth = 4; ctx.lineCap = 'round'; for (const x of [-5, 5]) { ctx.beginPath(); ctx.moveTo(x, -13.5); ctx.lineTo(x, -13.5 + 9 * g); ctx.stroke(); } }
  ctx.restore();
}
function footDetails(ctx, F, pr, e, c) {
  const n = pr(F.sole).d; if (n < 0.12) return;                     // sole not facing the camera
  const o = pr([F.center[0] + F.axes[1][0] * -0.75, F.center[1] - F.axes[1][1] * 0.75, F.center[2] - F.axes[1][2] * 0.75]);
  const ux = pr(norm(F.axes[0])), uz = pr(norm(F.axes[2]));
  ctx.save(); oval(ctx, c, e, -BU.outline.limb / 2); ctx.clip(); ctx.globalAlpha *= smooth((n - 0.12) * 3); ctx.transform(ux.x, ux.y, uz.x, uz.y, o.x, o.y); ctx.fillStyle = P.blush;
  ctx.beginPath(); ctx.ellipse(0, -4, 7.8, 8.6, 0, 0, TAU); ctx.fill();
  for (const [x, y] of [[-8, 9.5], [0, 13], [8, 9.5]]) { ctx.beginPath(); ctx.arc(x, y, 3.2, 0, TAU); ctx.fill(); }
  ctx.restore();
}
const depthOf = (L, pr, ref) => { const a = pr(L.root).d; return a - ref + 0.35 * (pr(L.end).d - a); };

// Draw a solved pose. The current transform must already place (0, 0) at the ground point under Bu,
// 1 canvas unit = 1 Bu unit, y down. yaw = body turn in degrees.
export function paintBu(ctx, pose, { shadow = 0.16, spec = BU, J = solveBu(pose, spec), hide = null } = {}) {
  const yaw = pose.yaw, pr = projector(yaw), ref = pr(J.hip).d, off = part => hide && hide.includes(part);
  if (shadow > 0) {
    const k = clamp(1 - pose.lift / 170, 0.25, 1), c = pr([J.hip[0], 0, J.hip[2]]);
    ctx.save(); ctx.globalAlpha *= shadow * k; ctx.fillStyle = P.plum; ctx.beginPath(); ctx.ellipse(c.x * 0.7, 0, 66 * lerp(0.62, 1, k), 9 * lerp(0.62, 1, k), 0, 0, TAU); ctx.fill(); ctx.restore();
  }
  ctx.save(); ctx.translate(0, -pose.lift);
  const props = pose.props.map(p => ({ p, c: pr(p.at || [0, 0, 0]) }));
  const paintProps = layer => { for (const { p, c } of props) if ((p.layer || 'front') === layer) { ctx.save(); ctx.translate(c.x, c.y); drawProp(ctx, p, { yaw: (p.yaw || 0) + yaw }); ctx.restore(); } };
  const legs = SIDES.map(s => ({ s, L: J.legs[s], z: depthOf(J.legs[s], pr, ref) })).sort((a, b) => a.z - b.z);
  const arms = SIDES.map(s => ({ s, L: J.arms[s], A: pose.arms[s], z: depthOf(J.arms[s], pr, ref) })).sort((a, b) => a.z - b.z);
  // standing legs melt into the body completely; a raised thigh (sitting) keeps its outline up to the hip
  const legOpen = L => lerp(70, J.spec.leg.r + 5, smooth((L.joint[1] - L.root[1] + 15) / 13));
  const leg = ({ L }, near) => { const F = L.foot, c = pr(F.center), e = projectEllipsoid(F.axes, pr); drawLimb(ctx, J, pr, L, J.spec.leg.r, { c, e }, { R: near ? legOpen(L) : 0, details: () => footDetails(ctx, F, pr, e, c) }); };
  const arm = ({ L, A }, near, head = null) => { const paw = pawShape(J, L, pr); drawLimb(ctx, J, pr, L, J.spec.arm.r, paw, { R: near ? J.spec.arm.r + 7 : 0, head, details: () => pawDetails(ctx, paw, A) }); };
  const FAR = -7, tail = () => {
    if (off('tail')) return; const c = pr(J.tail), wag = J.tailWag * Math.cos(yaw * DEG) * 0.3, e = { rx: J.spec.tail.r, ry: J.spec.tail.r * 0.94, a: 0 };
    oval(ctx, { x: c.x + wag, y: c.y }, e, 4.5); ctx.fillStyle = P.plum; ctx.fill(); oval(ctx, { x: c.x + wag, y: c.y }, e, -4.5); ctx.fillStyle = P.cream; ctx.fill();
  };
  const tailFront = pr(J.tail).d - pr(J.pelvis).d > 20;
  paintProps('back');
  if (!tailFront) tail();
  for (const a of arms) if (a.z < FAR && !(a.A.front > 0.5)) arm(a, false);
  for (const l of legs) if (l.z < FAR) leg(l, false);
  paintProps('behindBody');
  if (!off('torso')) {
    traceTorso(ctx, J, pr); ctx.fillStyle = P.cream; ctx.fill();
    ctx.save(); ctx.clip(); drawTummy(ctx, J, pr); ctx.restore();
    traceTorso(ctx, J, pr); ctx.strokeStyle = P.plum; ctx.lineWidth = BU.outline.body; ctx.lineJoin = 'round'; ctx.stroke();
  }
  for (const l of legs) if (l.z >= FAR) { joinLimb(ctx, J, pr, l.L, J.spec.leg.r, legOpen(l.L)); leg(l, true); }
  for (const a of arms) if (a.z >= FAR) joinLimb(ctx, J, pr, a.L, J.spec.arm.r, J.spec.arm.r + 7);
  if (!off('torso')) {                                                // joints are in: the tummy goes back on top, down to the thighs
    const lw = BU.outline.limb, low = Math.min(...legs.map(({ L }) => { const h = pr(L.root).y, k = pr(L.joint).y; return Math.min(h - J.spec.leg.r + lw / 2, k - J.spec.leg.r - lw / 2); }));
    ctx.save(); ctx.beginPath(); ctx.rect(-300, -600, 600, 600 + low); ctx.clip(); traceTorso(ctx, J, pr, -BU.outline.body / 2); ctx.clip(); drawTummy(ctx, J, pr); ctx.restore();
  }
  if (tailFront) tail();
  paintProps('body');
  for (const a of arms) if (a.z >= FAR && !(a.A.front > 0.5)) arm(a, true);
  if (!off('head')) {
    const h = pr(J.head), c = Math.cos(yaw * DEG), s = Math.sin(yaw * DEG);
    ctx.save(); ctx.translate(h.x, h.y);
    drawHead(ctx, { yaw: yaw + J.headYaw, roll: J.headRoll * c + J.headPitch * s, pitch: J.headPitch, face: pose.face, ears: pose.ears });
    ctx.restore();
  }
  for (const a of arms) if (a.A.front > 0.5) { const h = pr(J.head); arm(a, a.z >= FAR, { x: h.x, y: h.y, a: J.headRoll * Math.cos(yaw * DEG) * DEG }); }
  paintProps('front');
  // paws that hold something close over the prop
  for (const a of arms) if (a.A.grip > 0.5 && props.length) {
    const paw = pawShape(J, a.L, pr); oval(ctx, paw.c, paw.e, 4); ctx.fillStyle = P.plum; ctx.fill(); oval(ctx, paw.c, paw.e, -4); ctx.fillStyle = P.cream; ctx.fill();
    const m = pr(a.L.joint), b = pr(a.L.end), q = 0.45; ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(lerp(b.x, m.x, q), lerp(b.y, m.y, q)); ctx.strokeStyle = P.cream; ctx.lineWidth = 2 * J.spec.arm.r - 8; ctx.lineCap = 'butt'; ctx.stroke();
    pawDetails(ctx, paw, a.A);
  }
  paintProps('top');
  if (pose.waveLines > 0.02) { // official motion lines next to a waving paw
    const b = pr(J.arms.pink.end); ctx.save(); ctx.globalAlpha *= clamp(pose.waveLines); ctx.translate(b.x - 218, b.y - 148); ctx.strokeStyle = P.plum; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(230, 112); ctx.quadraticCurveTo(242, 122, 241, 136); ctx.moveTo(240, 100); ctx.quadraticCurveTo(254, 116, 253, 136); ctx.stroke(); ctx.restore();
  }
  ctx.restore();
  return J;
}
export { sub };
