// Pose -> joint positions in Bu's own 3D space, plus the projection to the picture plane.
import { BU } from './spec.mjs';
import { add, clamp, DEG, lerp, mul, norm, pitchBy, rollBy, sub, twoBone, yawBy } from './math.mjs';
import { SIDES, sign } from './pose.mjs';

// 3x3 matrix helpers for ellipsoids (feet, paws): columns are the rotated axes scaled by the radii.
const axes = (half, rot) => [rot([half[0], 0, 0]), rot([0, half[1], 0]), rot([0, 0, half[2]])];
const lowest = ax => Math.hypot(ax[0][1], ax[1][1], ax[2][1]);

export function footFrame(f, side, spec = BU) {
  const rot = p => yawBy(pitchBy(p, -f.pitch), f.out * sign(side));
  const ax = axes(spec.foot.half, rot);
  // y is the clearance between the ground and the lowest point of the outlined foot, at any pitch.
  const c = [f.x, f.y + lowest(ax) + spec.outline.limb / 2, f.z];
  const ankle = add(c, rot([0, spec.foot.ankleUp - spec.foot.half[1] + 3, -spec.foot.forward]));
  return { center: c, axes: ax, ankle, sole: rot([0, -1, 0]), rot };
}

// How far a foot's centre travels forward while it rolls on the ground from flat to the given pitch.
// Height of the centre times the angle turned = rolling without slipping, so toes and heels never skid.
export function rollShift(pitch, spec = BU) {
  const [, b, a] = spec.foot.half, end = -pitch * DEG, n = 12, h = q => Math.hypot(a * Math.sin(q), b * Math.cos(q)) + spec.outline.limb / 2;
  let sum = 0; for (let i = 0; i <= n; i++) sum += h(end * i / n) * (i === 0 || i === n ? 1 : i % 2 ? 4 : 2);
  return sum * end / (3 * n);
}

export function solveBu(pose, spec = BU) {
  const b = pose.body, J = { spec };
  const feet = {}; for (const s of SIDES) feet[s] = footFrame(pose.feet[s], s, spec);
  // Lower the pelvis just enough for both legs to reach their feet. This is what makes walking bob
  // naturally and keeps planted feet planted.
  const reach = (spec.leg.upper + spec.leg.lower) * 0.992;
  let hipY = spec.hip.y + b.y;
  for (const s of SIDES) {
    const dx = b.x + sign(s) * spec.hip.x - feet[s].ankle[0], dz = b.z + spec.hip.z - feet[s].ankle[2], h = Math.hypot(dx, dz);
    const top = feet[s].ankle[1] + Math.sqrt(Math.max(1, reach * reach - Math.min(h, reach * 0.97) ** 2));
    if (!pose.feet[s].free) hipY = Math.min(hipY, top);
  }
  const hip = [b.x, hipY, b.z], sq = b.squash, wide = 1 / Math.sqrt(sq);
  const up = p => add(hip, rollBy(pitchBy([p[0], (p[1] - spec.hip.y) * sq, p[2]], b.lean), b.side));
  J.hip = hip; J.squash = sq; J.wide = wide;
  J.pelvis = up(spec.torso.pelvis); J.chest = up(spec.torso.chest); J.neck = up(spec.torso.neck);
  J.tail = up(spec.tail.center); J.tailWag = pose.tail;
  const H = pose.head;
  J.headRoll = H.roll + b.side * 0.45; J.headPitch = H.pitch + b.lean * 0.4; J.headYaw = H.yaw;
  J.head = add(add(J.neck, [0, H.dy, 0]), rollBy(pitchBy([0, spec.head.neckToCenter, spec.head.center[2]], J.headPitch * 0.35), J.headRoll * 0.5));
  J.arms = {}; J.legs = {};
  for (const s of SIDES) {
    const k = sign(s), A = pose.arms[s];
    const sh = up(add(yawBy([k * spec.shoulder.x * wide, 0, spec.shoulder.z], b.twist), [0, spec.shoulder.y, 0]));
    const r = A.reach, arm = twoBone(sh, add(sh, [r[0] * k, r[1], r[2]]), spec.arm.upper, spec.arm.lower, [A.pole[0] * k, A.pole[1], A.pole[2]]);
    J.arms[s] = { root: sh, joint: arm.joint, end: arm.end, over: arm.over };
    const h = add(hip, rollBy(yawBy([k * spec.hip.x, 0, spec.hip.z], -b.twist * 0.6), b.side * 0.4));
    const leg = twoBone(h, feet[s].ankle, spec.leg.upper, spec.leg.lower, [k * 0.28, 0.12, 1]);
    J.legs[s] = { root: h, joint: leg.joint, end: leg.end, over: leg.over, foot: feet[s] };
  }
  J.hipDrop = spec.hip.y + b.y - hipY;
  return J;
}
// Orthographic view. d = depth towards the camera.
export function projector(yaw) {
  const c = Math.cos(yaw * DEG), s = Math.sin(yaw * DEG);
  return p => ({ x: p[0] * c + p[2] * s, y: -p[1], d: -p[0] * s + p[2] * c });
}
// Outline of an ellipsoid as seen by the camera: { rx, ry, a }.
export function projectEllipsoid(ax, project) {
  let A = 0, B = 0, C = 0;
  for (const v of ax) { const q = project(v); A += q.x * q.x; B += q.x * q.y; C += q.y * q.y; }
  const m = (A + C) / 2, h = Math.hypot((A - C) / 2, B);
  return { rx: Math.sqrt(m + h), ry: Math.sqrt(Math.max(0, m - h)), a: Math.atan2(2 * B, A - C) / 2 };
}
export { clamp, lerp, mul, norm, sub };
