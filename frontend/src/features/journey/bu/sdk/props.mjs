// Props in Bu's own drawing language: plum outline, brand colours, rounded corners.
// Each painter draws around (0, 0) in units, y down. view = cos/sin of the yaw where it matters.
import { POSES } from '../poses.generated.mjs';
import { drawOfficialShape } from '../rig.mjs';
import { BU } from './spec.mjs';
import { DEG, lerp, TAU } from './math.mjs';
const P = BU.palette;
const box = (ctx, x, y, w, h, r, fill, lw = 7) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fillStyle = fill; ctx.fill(); if (lw) { ctx.strokeStyle = P.plum; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.stroke(); } };
const line = (ctx, pts, c, w) => { ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(...p) : ctx.moveTo(...p))); ctx.strokeStyle = c; ctx.lineWidth = w; ctx.lineCap = ctx.lineJoin = 'round'; ctx.stroke(); };
const star = (ctx, r, r2 = r * 0.52) => { ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r2 : r; ctx.lineTo(Math.cos(a) * q, Math.sin(a) * q); } ctx.closePath(); };
const bookFlat = (ctx, w, h, c, mark = true) => { box(ctx, -w / 2, -h / 2, w, h, 5, c, 7); box(ctx, w / 2 - 8, -h / 2 + 4, 6, h - 8, 2, P.cream, 0); if (mark) box(ctx, -w / 2 + 9, -h * 0.13, w * 0.3, h * 0.26, 2, P.cream, 0); };

export const PROPS = {
  // Open book. open = yaw of the viewer relative to the cover: front view shows the cover.
  book(ctx, o) {
    const c = Math.abs(Math.cos((o.yaw || 0) * DEG)), W = lerp(12, 46, c), H = 62, col = o.color || P.pink, lift = lerp(10, 5, c);
    if (c > 0.35) {
      // pages peek out on top, two cover halves meet at the spine
      for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(0, -H / 2 + 3); ctx.quadraticCurveTo(s * W * 0.5, -H / 2 - lift - 5, s * (W - 3), -H / 2 + 1); ctx.lineTo(s * (W - 3), 0); ctx.lineTo(0, 0); ctx.closePath(); ctx.fillStyle = '#fff'; ctx.fill(); ctx.strokeStyle = P.plum; ctx.lineWidth = 6; ctx.lineJoin = 'round'; ctx.stroke(); }
      if (o.flip > 0 && o.flip < 1) { const a = Math.PI * o.flip, x = Math.cos(a) * W * 0.9; ctx.beginPath(); ctx.moveTo(0, -H / 2 + 6); ctx.quadraticCurveTo(x * 0.5, -H / 2 - lift - 16 * Math.sin(a), x, -H / 2 - 12 * Math.sin(a)); ctx.lineTo(x, 4 - 12 * Math.sin(a)); ctx.lineTo(0, 6); ctx.closePath(); ctx.fillStyle = P.pale; ctx.fill(); ctx.lineWidth = 4; ctx.stroke(); }
      for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(0, -H / 2 + 7); ctx.lineTo(s * W, -H / 2 + 1); ctx.quadraticCurveTo(s * (W + 3), -H / 2 + 1, s * (W + 3), -H / 2 + 6); ctx.lineTo(s * (W + 3), H / 2 - 5); ctx.quadraticCurveTo(s * (W + 3), H / 2 - 1, s * W, H / 2 - 1); ctx.lineTo(0, H / 2 + 4); ctx.closePath(); ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = P.plum; ctx.lineWidth = 7; ctx.stroke(); }
      line(ctx, [[0, -H / 2 + 8], [0, H / 2 + 3]], P.plum, 5);
      ctx.save(); ctx.translate(W * 0.52, 3); ctx.scale(c, 1); star(ctx, 12); ctx.fillStyle = P.sun; ctx.fill(); ctx.restore();
    } else {
      // seen from the side: a V of two covers
      line(ctx, [[-20, -H / 2 + 2], [0, H / 2], [20, -H / 2 + 8]], P.plum, 15); line(ctx, [[-14, -H / 2 + 8], [0, H / 2 - 6], [14, -H / 2 + 12]], '#fff', 9); line(ctx, [[-20, -H / 2 + 2], [0, H / 2], [20, -H / 2 + 8]], col, 5);
    }
  },
  closedBook(ctx, o) { bookFlat(ctx, 62, 46, o.color || P.pink); },
  books(ctx, o) {
    const n = Math.round(o.count || 3), cols = [P.pink, P.sun, '#7cc6b4', P.blush, '#8f7ad6'], h = 20;
    for (let i = 0; i < n; i++) { const w = 74 - (i % 3) * 6, x = ((i * 37) % 11) - 5, y = -h * i, lean = (o.wobble || 0) * i * 1.6; ctx.save(); ctx.translate(x + lean * 1.2, y); ctx.rotate(lean * 0.012); box(ctx, -w / 2, -h, w, h, 5, cols[i % cols.length], 7); box(ctx, w / 2 - 13, -h + 6, 9, h - 12, 1, P.cream, 0); ctx.restore(); }
  },
  star(ctx, o) { star(ctx, o.r || 30); ctx.fillStyle = P.sun; ctx.fill(); ctx.strokeStyle = P.plum; ctx.lineWidth = 8; ctx.lineJoin = 'round'; ctx.stroke(); },
  // Official pencil from bu-writing.svg, tip at (0, 0).
  pencil(ctx, o) {
    ctx.save(); ctx.scale(0.82, 0.82); ctx.rotate(-35 * DEG); ctx.translate(-207, -240);
    // the source group is rotated 35 degrees around 208,196; undo that so rot = 0 means upright
    ctx.translate(208, 196); ctx.rotate(0); ctx.translate(-208, -196);
    const tip = [207, 240], a = 35 * DEG, dx = tip[0] - 208, dy = tip[1] - 196, rx = 208 + dx * Math.cos(a) - dy * Math.sin(a), ry = 196 + dx * Math.sin(a) + dy * Math.cos(a);
    ctx.translate(tip[0] - rx, tip[1] - ry); drawOfficialShape(ctx, POSES.writing.face[10]); ctx.restore();
  },
  notebook(ctx, o) { // on a desk, seen almost edge-on
    ctx.beginPath(); ctx.moveTo(-40, 0); ctx.lineTo(40, 0); ctx.lineTo(48, -9); ctx.lineTo(-32, -9); ctx.closePath(); ctx.fillStyle = '#fff'; ctx.fill(); ctx.strokeStyle = P.plum; ctx.lineWidth = 6; ctx.lineJoin = 'round'; ctx.stroke();
    const k = o.ink ?? 1; if (k > 0.02) line(ctx, [[-20, -5], [lerp(-20, 26, k), -5]], P.pink, 3);
  },
  desk(ctx) { const legs = [-62, 62]; for (const x of legs) line(ctx, [[x, 6], [x, 40]], P.plum, 17); for (const x of legs) line(ctx, [[x, 6], [x, 40]], P.sun, 5); box(ctx, -84, -7, 168, 15, 7, P.sun, 7); },
  // Card with a short word, for teaching scenes.
  card(ctx, o) { box(ctx, -42, -31, 84, 62, 10, '#fff', 7); ctx.fillStyle = P.pink; ctx.font = `800 ${o.size || 32}px "Baloo 2", system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(o.text || 'Aa', 0, 3); },
  box(ctx, o) { box(ctx, -36, -52, 72, 52, 6, o.color || P.sun, 8); box(ctx, -9, -52, 18, 18, 0, P.cream, 6); },
};
// Your own prop: registerProp('mug', (ctx, options) => { ...draw around 0,0 in units... })
export function registerProp(kind, painter) { if (typeof painter !== 'function') throw new TypeError('painter must be a function'); PROPS[kind] = painter; }
export function drawProp(ctx, prop, extra = {}) {
  const painter = PROPS[prop.kind]; if (!painter) throw new RangeError('Unknown prop: ' + prop.kind + '. Known: ' + Object.keys(PROPS).join(', '));
  const s = prop.scale ?? 1; if (s < 0.01) return;
  ctx.save(); ctx.rotate((prop.rot || 0) * DEG); ctx.scale(s, s); painter(ctx, { ...prop, ...extra }); ctx.restore();
}
export { TAU };
