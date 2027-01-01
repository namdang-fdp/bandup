// A performance on a time line. Build it once, then ask for any time: actor.draw(ctx, t).
// Positions are canvas pixels, times are seconds. Same t, same picture.
import { clamp, DEG, lerp, smooth } from './math.mjs';
import { blendPose, express } from './pose.mjs';
import { ACTION_INFO, applyControls, drawPose, drawProp, GAIT, LIFT, need, rawPose, STAIRS, withEarPhysics } from './core.mjs';

const YAW = { walk: 58, run: 62, hop: 50, carry: 52, climb: 60 };
// Distance over time with soft start and stop. Returns 0..1 for time 0..1, ramp = share used to speed up.
const travelCurve = (k, r) => { k = clamp(k); const v = 1 / (1 - r); return k < r ? v * k * k / (2 * r) : k > 1 - r ? 1 - v * (1 - k) ** 2 / (2 * r) : v * (k - r / 2); };

export function createActor({ x = 0, y = 0, scale = 1, yaw = 0, blend = 0.3, earPhysics = 1 } = {}) {
  need(scale > 0, 'scale must be > 0');
  const segs = [], placed = []; let end = 0, cx = x, cy = y, cyaw = yaw;
  const push = (dur, sample, opts = {}) => { need(dur > 0, 'duration must be > 0'); segs.push({ a: end, z: end + dur, sample, blend: Math.min(opts.blend ?? blend, dur), x0: cx, y0: cy, x1: opts.x1 ?? cx, y1: opts.y1 ?? cy, move: opts.move || null, moveY: opts.moveY || opts.move || null, name: opts.name }); end += dur; cx = opts.x1 ?? cx; cy = opts.y1 ?? cy; return api; };
  const finish = (p, o) => { if (o.expression) { const m = p.face.mouth, ck = p.face.clock; express(p, o.expression); p.face.mouth = m; p.face.clock = ck; } return o.controls ? applyControls(p, o.controls) : p; };
  function go(action, toX, o = {}) {
    const g = GAIT[action], dx = toX - cx, dir = dx < 0 ? -1 : 1, ang = o.yaw ?? YAW[action], perUnit = Math.sin(ang * DEG) * scale;
    const units = Math.abs(dx) / perUnit; if (units < 0.5) return api;
    const cycles = Math.max(0.5, Math.round(units / g.stride * 2) / 2), eff = units / cycles, sp = o.speed ?? 1;   // whole steps, so Bu arrives with both feet home
    need(Math.abs(eff / g.stride - 1) < 0.75, `${action} of ${Math.round(Math.abs(dx))} px is too short`);
    const cruise = cycles * g.cycle / sp, ramp = Math.min(0.32, 0.28 / Math.max(0.3, cruise)), dur = cruise / (1 - ramp);
    cyaw = dir * ang; const d = u => travelCurve(u / dur, ramp) * cycles;
    return push(dur, u => { const p = rawPose(action, 0, { ...o, yaw: undefined, expression: o.expression, distance: d(u) * g.stride }), k = eff / g.stride; for (const s of ['cream', 'pink']) p.feet[s].z = (p.feet[s].z - p.feet[s].roll) * k + p.feet[s].roll; p.yaw = dir * ang; p.face.clock = u; return o.controls ? applyControls(p, o.controls) : p; }, { ...o, x1: toX, move: u => travelCurve(u / dur, ramp), name: action });
  }
  const api = {
    // Any action for some seconds. options go to the action; expression, controls, yaw also work.
    do(action, seconds, o = {}) { const info = ACTION_INFO[action]; need(info, `Unknown action "${action}"`); need(!info.travels || action === 'hop', `use ${action === 'climb' ? 'climb(steps)' : action + 'To(x)'} to move`); if (o.yaw !== undefined) cyaw = o.yaw; const face = o.yaw ?? (action === 'write' ? 26 : o.keepYaw ? cyaw : 0); cyaw = face; return push(seconds ?? info.duration, u => { const p = finish(rawPose(action, u, action === 'hop' ? { ...o, travel: false, expression: undefined } : { ...o, expression: undefined }), o); p.yaw = action === 'turn' ? p.yaw + face : face; return p; }, { ...o, name: action }); },
    wait(seconds = 1, o = {}) { return api.do('idle', seconds, { keepYaw: true, ...o }); },
    walkTo(toX, o) { return go('walk', toX, o); },
    runTo(toX, o) { return go('run', toX, o); },
    hopTo(toX, o) { return go('hop', toX, o); },
    carryTo(toX, o) { return go('carry', toX, o); },
    // Climb the stairs drawn by drawStairs({ x, y, scale, steps, yaw }) starting at the actor's position.
    climb(steps, o = {}) {
      need(Number.isInteger(steps) && steps > 0, 'climb needs a whole number of steps');
      const ang = o.yaw ?? YAW.climb, S = STAIRS, len = steps + S.finish - S.start, dur = len * S.cycle / 2 / (o.speed ?? 1), at = u => rawPose('climb', 0, { ...o, steps, progress: S.start + u / dur * len });
      cyaw = ang; return push(dur, u => { const p = at(u); p.yaw = ang; p.face.clock = u; return o.controls ? applyControls(p, o.controls) : p; }, { ...o, x1: cx + (steps + S.end) * S.run * Math.sin(ang * DEG) * scale, y1: cy - steps * S.rise * scale, move: u => at(u).travel[0] / ((steps + S.end) * S.run), moveY: u => at(u).travel[1] / (steps * S.rise), name: 'climb' });
    },
    // Take an object from the floor, or from a surface { height } units high. Before that the actor also draws the
    // object where it lies, so nothing has to be placed by hand. putDown leaves it there.
    pickUp(prop = 'books', o = {}) {
      const yaw = o.yaw ?? (Math.abs(cyaw) > 20 ? cyaw : YAW.carry), a = end, spot = { kind: prop, options: o.propOptions || {}, x: cx + LIFT.reach * Math.sin(yaw * DEG) * scale, y: cy - (o.height || 0) * scale };
      const last = placed.find(q => q.kind === prop && q.to === Infinity && Math.hypot(q.x - spot.x, q.y - spot.y) < 90 * scale), to = a + LIFT.handover;
      if (last) last.to = to; else placed.push({ ...spot, from: o.appears ?? -Infinity, to });
      return api.do('pickUp', LIFT.duration, { ...o, prop, yaw, placed: true });
    },
    putDown(prop = 'books', o = {}) {
      const yaw = o.yaw ?? (Math.abs(cyaw) > 20 ? cyaw : YAW.carry);
      placed.push({ kind: prop, options: o.propOptions || {}, x: cx + LIFT.reach * Math.sin(yaw * DEG) * scale, y: cy - (o.height || 0) * scale, from: end + LIFT.duration - LIFT.handover, to: Infinity });
      return api.do('putDown', LIFT.duration, { ...o, prop, yaw, placed: true });
    },
    // Objects lying in the scene at time t: [{ kind, x, y, options }]
    objects(t) { return placed.filter(q => t >= q.from && t < q.to); },
    drawObjects(ctx, t, { scale: k = scale, dx = 0, dy = 0 } = {}) { for (const q of api.objects(t)) { ctx.save(); ctx.translate(q.x + dx, q.y + dy); ctx.scale(k, k); drawProp(ctx, { kind: q.kind, ...q.options }, { yaw: 0 }); ctx.restore(); } },
    // Talk with explicit mouth timing: visemes = [[seconds, 'A'], ...] relative to the start.
    say(seconds, o = {}) { return api.do('talk', seconds, o); },
    get duration() { return end; }, get scale() { return scale; }, get x() { return cx; }, get y() { return cy; },
    get segments() { return segs.map(({ a, z, name }) => ({ from: a, to: z, action: name })); },
    // { pose, x, y } at time t
    at(t) {
      need(segs.length > 0, 'the actor has no actions yet');
      let i = segs.findIndex(s => t < s.z); if (i < 0) i = segs.length - 1; const s = segs[i], u = clamp(t - s.a, 0, s.z - s.a);
      const k = s.move ? s.move(u) : 0, ky = s.moveY ? s.moveY(u) : 0; let raw = x => { let j = segs.findIndex(q => x < q.z); if (j < 0) j = segs.length - 1; const q = segs[j], v = clamp(x, 0, end) - q.a, p = q.sample(v); if (j > 0 && v < q.blend) { const b = segs[j - 1]; return blendPose(b.sample(b.move ? b.z - b.a : b.z - b.a + v), p, smooth(v / q.blend)); } return p; };
      return { pose: withEarPhysics(raw, t, earPhysics), x: lerp(s.x0, s.x1, k), y: lerp(s.y0, s.y1, ky) };
    },
    draw(ctx, t, o = {}) { const q = api.at(t), r = drawPose(ctx, q.pose, { scale, ...o, x: q.x + (o.dx || 0), y: q.y + (o.dy || 0) }); if (o.objects !== false) api.drawObjects(ctx, t, o); return r; },
  };
  return api;
}
