import * as THREE from 'three';
import { Batch, newId, pick, rnd, warp } from './batch.js';
import { C } from './palette.js';

export { C };

// The shared toolbox: an inked batch, a colour-only batch, signs, and props used in more than one place.
export function kit() {
  const b = new Batch(); // inked
  const t = new Batch(); // ticks and paint, colour only
  b.glow = { color: C.glassLit, parts: [] }; // lights up after dark
  t.stack = b.stack; // both follow the same house
  const signs = [];

  const sign = (batch, text, w, h, x, y, z, o = {}) => {
    const m = batch.stack.at(-1).clone().multiply(
      new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...(o.rot ?? [0, 0, 0]))).setPosition(x, y, z),
    );
    signs.push({ text, w, h, m, bg: C.cream, fg: C.ink, ...o });
  };

  // Short pen strokes on a wall facing +z: they read as brick and worn plaster.
  const strokes = (n, x0, x1, y0, y1, z) => {
    for (let i = 0; i < n; i++) {
      const x = rnd(x0, x1), y = rnd(y0, y1), w = rnd(0.1, 0.24);
      t.box(w, 0.022, 0.01, C.ink, x, y, z);
      if (rnd() > 0.5) t.box(w * 0.6, 0.022, 0.01, C.ink, x + rnd(-0.06, 0.1), y - 0.09, z);
    }
  };

  const plant = (x, y, z, s = 1, flower) => {
    b.cyl(0.15 * s, 0.11 * s, 0.24 * s, pick([C.clay, C.cream, C.teal]), x, y, z);
    const id = newId();
    b.blob(0.2 * s, C.leaf, x, y + 0.38 * s, z, { id });
    b.blob(0.14 * s, C.leafDark, x + 0.1 * s, y + 0.3 * s, z + 0.08 * s);
    if (flower) for (let i = 0; i < 3; i++) b.blob(0.055 * s, flower, x + rnd(-0.14, 0.14) * s, y + rnd(0.42, 0.56) * s, z + rnd(0.05, 0.16) * s);
  };

  const stool = (x, z, c, y = 0.12) => {
    b.cyl(0.17, 0.23, 0.34, c, x, y, z, { sides: 8 });
    b.cyl(0.19, 0.19, 0.05, c, x, y + 0.34, z, { sides: 8 });
  };

  // Signs follow the same warp as the walls behind them
  const finish = () => ({
    inked: b.build(), glow: b.build(b.glow.parts), ticks: t.build(),
    signs: signs.map(({ text, w, h, m, bg, fg }) => {
      const g = new THREE.PlaneGeometry(w, h, 6, 1).applyMatrix4(m);
      const p = g.attributes.position, v = new THREE.Vector3();
      for (let i = 0; i < p.count; i++) p.setXYZ(i, ...warp(v.fromBufferAttribute(p, i)).toArray());
      g.setAttribute('partId', new THREE.BufferAttribute(new Float32Array(p.count).fill(newId()), 1));
      return { geometry: g, map: signTexture(text, w / h, bg, fg) };
    }),
  });

  return { b, t, sign, strokes, plant, stool, finish };
}

export function buildTown() {
  const { b, t, sign, strokes, plant, stool, finish } = kit();

  const awning = (w, y, z, depth, c1, c2) => {
    const n = Math.round(w / 0.34);
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + (i + 0.5) * (w / n);
      const c = i % 2 ? c1 : c2;
      b.box(w / n, 0.05, depth, c, x, y, z + depth / 2, { rot: [0.42, 0, 0] });
      b.box(w / n, 0.2, 0.04, c, x, y - depth * 0.2 - 0.2, z + depth * 0.955);
    }
  };

  const windowAt = (x, y, z, w, h, shutter, lit) => {
    b.box(w + 0.16, h + 0.16, 0.08, C.cream, x, y - 0.08, z);
    b.box(w, h, 0.04, lit ? C.glassLit : C.glass, x, y, z + 0.05);
    b.box(0.05, h, 0.05, C.cream, x, y, z + 0.07);
    b.box(w, 0.05, 0.05, C.cream, x, y + h * 0.62, z + 0.07);
    if (shutter) for (const s of [-1, 1]) {
      b.box(w * 0.46, h, 0.05, shutter, x + s * (w * 0.76), y, z + 0.1, { rot: [0, s * 0.35, 0] });
      for (let i = 1; i < 5; i++) t.box(w * 0.32, 0.018, 0.01, C.ink, x + s * (w * 0.76), y + (h * i) / 5, z + 0.135, { rot: [0, s * 0.35, 0] });
    }
    b.box(w + 0.3, 0.07, 0.2, C.cream, x, y - 0.15, z + 0.08);
  };

  const balcony = (w, y, z, rail, flower) => {
    b.box(w, 0.12, 0.75, C.cream, 0, y, z + 0.37);
    b.box(w, 0.07, 0.07, rail, 0, y + 0.72, z + 0.7);
    const id = newId();
    for (let i = 0; i <= w / 0.24; i++) b.box(0.035, 0.62, 0.035, rail, -w / 2 + 0.04 + i * 0.236, y + 0.12, z + 0.7, { id });
    plant(-w / 2 + 0.3, y + 0.12, z + 0.4, 1.1, flower);
    plant(w / 2 - 0.3, y + 0.12, z + 0.38, 0.85);
  };

  const gable = (w, d, y, h, color, wall) => {
    const s = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, h)]);
    b.add(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }), wall, { pos: [0, y, -d / 2] });
    const a = Math.atan2(h, w / 2), len = Math.hypot(h, w / 2) + 0.35;
    for (const side of [-1, 1]) {
      const n = 4;
      for (let i = 0; i < n; i++) {
        const k = (i + 0.5) / n, off = (0.5 - k) * -len;
        const cx = side * (w / 4 + 0.13) - side * Math.cos(a) * off * -1, cy = y + h / 2 - 0.13 - Math.sin(a) * off;
        b.box(len / n + 0.03, 0.1, d + 0.4, color, cx, cy + 0.03, 0, { rot: [0, 0, -side * (a - 0.05)] });
      }
    }
    b.box(0.2, 0.14, d + 0.46, color, 0, y + h + 0.02, 0);
  };

  const tank = (x, y, z) => {
    for (const dx of [-0.25, 0.25]) b.box(0.07, 0.4, 0.5, C.glass, x + dx, y, z);
    b.add(new THREE.CylinderGeometry(0.34, 0.34, 1, 16), C.steel, { pos: [x, y + 0.72, z], rot: [0, 0, Math.PI / 2] });
    for (const dx of [-0.25, 0, 0.25]) t.add(new THREE.TorusGeometry(0.345, 0.01, 4, 20), C.ink, { pos: [x + dx, y + 0.72, z], rot: [0, Math.PI / 2, 0] });
  };

  // A tube house. Local origin: middle of the front wall at street level, facing +z.
  const house = ({ w, d, floors, wall, trim, shutter, roof, shop, flower, side }) => {
    const ground = 2.35, fh = 1.95, h = ground + floors * fh;
    b.box(w, h, d, wall, 0, 0, -d / 2);
    b.box(w + 0.02, 0.35, 0.06, trim, 0, 0, 0.02);
    b.box(w + 0.1, 0.13, 0.16, C.cream, 0, ground, 0.05);
    shop(w, ground);
    for (let f = 0; f < floors; f++) {
      const y = ground + f * fh;
      if (f % 2 === 0) balcony(w - 0.25, y + 0.05, 0, trim, flower);
      const n = w > 3.2 ? 2 : 1;
      for (let i = 0; i < n; i++) windowAt(n === 1 ? 0 : (i - 0.5) * w * 0.5, y + 0.62, 0.02, n === 1 ? 0.95 : 0.66, 1, shutter, rnd() > 0.6);
      strokes(5, -w / 2 + 0.15, w / 2 - 0.3, y + 0.3, y + 1.8, 0.01);
    }
    // The long side wall of an end house: small windows, an AC unit, a drain pipe, worn plaster
    if (side) b.at((side * w) / 2, 0, -d / 2, (side * Math.PI) / 2, () => {
      for (let f = 0; f <= floors; f++) {
        const y = 1.1 + f * fh;
        windowAt(side * -0.45, y, 0.02, 0.5, 0.62, null, f === 1);
        strokes(7, -d / 2 + 0.2, d / 2 - 0.4, y - 0.6, y + 1.1, 0.012);
        if (f) {
          b.box(0.62, 0.42, 0.3, C.steel, side * 0.55, y, 0.16);
          b.cyl(0.15, 0.15, 0.02, C.glass, side * 0.47, y + 0.2, 0.32, { rot: [Math.PI / 2, 0, 0] });
        }
      }
      b.cyl(0.05, 0.05, h - 0.2, C.cream, side * (d / 2 - 0.14), 0.1, 0.06, { sides: 8 });
    });
    if (roof === 'gable') gable(w, d, h, 1.15, C.clay, wall);
    else {
      b.box(w + 0.16, 0.16, d + 0.16, C.cream, 0, h, -d / 2);
      b.box(w, 0.42, 0.12, wall, 0, h + 0.16, -0.06);
      b.box(w + 0.1, 0.1, 0.22, trim, 0, h + 0.58, -0.06);
      tank(-w * 0.18, h + 0.16, -d * 0.55);
      plant(w * 0.3, h + 0.16, -0.5, 1.3, flower);
    }
  };

  // Shop boards hang on the balcony front, clear of the awning
  const board = (text, w, h, bg, fg) => {
    b.box(w, h, 0.08, bg, 0, 2.3, 0.84, { rot: [0.06, 0, 0] });
    sign(b, text, w * 0.94, h * 0.86, 0, 2.3 + h / 2, 0.895, { rot: [0.06, 0, 0], bg, fg });
  };

  const banhMi = (w) => {
    b.box(w * 0.88, 1.85, 0.06, C.glassLit, 0, 0.1, 0.02);
    board('bánh mì Cô Ba', w * 0.8, 0.56, C.red, C.paper);
    awning(w * 0.96, 1.86, 0.1, 0.95, C.red, C.cream);
    for (let i = 0; i < 3; i++) b.box(w * 0.7, 0.05, 0.1, C.wood, 0, 0.95 + i * 0.32, 0.08);
    for (let i = 0; i < 9; i++) b.cyl(0.05, 0.05, 0.26, C.clay, -w * 0.3 + i * 0.255, 1 + (i % 3) * 0.32, 0.12, { sides: 8 });
    b.box(w * 0.62, 0.8, 0.55, C.teal, w * 0.1, 0.12, 0.6);
    b.box(w * 0.66, 0.07, 0.62, C.cream, w * 0.1, 0.92, 0.6);
    for (let i = 0; i < 7; i++) b.add(new THREE.CapsuleGeometry(0.085, 0.34, 4, 10), pick([C.clay, C.wood, C.butter]), { pos: [w * 0.1 - 0.75 + i * 0.25, 1.08, 0.6], rot: [Math.PI / 2 - 0.15, 0, rnd(-0.2, 0.2)] });
    stool(-w * 0.36, 0.85, C.blue);
  };

  const table = (x, z) => {
    b.cyl(0.42, 0.42, 0.06, C.cream, x, 0.72, z, { sides: 18 });
    b.cyl(0.05, 0.05, 0.6, C.glass, x, 0.12, z);
    b.cyl(0.075, 0.06, 0.2, C.wood, x - 0.12, 0.78, z + 0.08);
    b.cyl(0.075, 0.06, 0.2, C.sun, x + 0.16, 0.78, z - 0.06);
  };

  const cafe = (w) => {
    b.box(w * 0.88, 1.75, 0.08, C.cream, 0, 0.12, 0.02);
    b.box(w * 0.5, 1.15, 0.05, C.glassLit, -w * 0.15, 0.62, 0.06);
    b.box(0.05, 1.15, 0.06, C.cream, -w * 0.15, 0.62, 0.08);
    b.box(0.72, 1.55, 0.07, C.teal, w * 0.28, 0.13, 0.06);
    b.box(0.46, 0.8, 0.05, C.glass, w * 0.28, 0.75, 0.1);
    b.blob(0.05, C.sun, w * 0.28 - 0.26, 0.85, 0.14);
    b.box(w * 0.56, 0.08, 0.3, C.wood, -w * 0.15, 0.52, 0.14);
    for (let i = 0; i < 4; i++) b.cyl(0.07, 0.055, 0.17, pick([C.pink, C.sun, C.teal]), -w * 0.15 - 0.5 + i * 0.32, 0.6, 0.18);
    board('cà phê Mây', w * 0.74, 0.62, C.teal, C.cream);
    awning(w * 0.96, 1.86, 0.1, 1.05, C.teal, C.cream);
  };

  const books = (w) => {
    b.box(w * 0.9, 1.8, 0.08, C.pink, 0, 0.1, 0.02);
    b.box(w * 0.5, 1.25, 0.05, C.glassLit, w * 0.16, 0.45, 0.06);
    for (let r = 0; r < 2; r++) {
      b.box(w * 0.5, 0.05, 0.12, C.wood, w * 0.16, 0.5 + r * 0.55, 0.1);
      for (let x = -w * 0.07; x < w * 0.38; x += 0.115) b.box(0.09, rnd(0.26, 0.42), 0.1, pick([C.teal, C.sun, C.red, C.blue, C.sage, C.cream]), x, 0.55 + r * 0.55, 0.11, { rot: [0, 0, rnd(-0.06, 0.06)] });
    }
    b.box(0.7, 1.6, 0.07, C.cream, -w * 0.27, 0.12, 0.06);
    b.box(0.44, 0.9, 0.05, C.glass, -w * 0.27, 0.65, 0.1);
    board('Dog-Ear Books', w * 0.78, 0.6, C.sun, C.ink);
    awning(w * 0.96, 1.84, 0.1, 0.85, C.pink, C.cream);
    // Bargain crates on the pavement
    for (const x of [w * 0.02, w * 0.33]) {
      b.box(0.78, 0.42, 0.5, C.wood, x, 0.12, 0.85);
      for (let i = 0; i < 6; i++) b.box(0.09, 0.3, 0.36, pick([C.pink, C.teal, C.cream, C.blue, C.red]), x - 0.29 + i * 0.115, 0.38, 0.85, { rot: [0, 0, rnd(-0.08, 0.08)] });
    }
  };

  const florist = (w) => {
    b.box(w * 0.86, 1.8, 0.06, C.glass, 0, 0.1, 0.02);
    board('tiệm hoa Nắng', w * 0.82, 0.5, C.leafDark, C.cream);
    awning(w * 0.94, 1.84, 0.1, 0.8, C.sun, C.cream);
    for (let s = 0; s < 3; s++) {
      b.box(w * 0.8, 0.28 * (3 - s), 0.3, C.wood, 0, 0.12, 0.2 + s * 0.3);
      for (let i = 0; i < 5; i++) {
        const x = -w * 0.32 + i * w * 0.16, y = 0.12 + 0.28 * (3 - s), z = 0.2 + s * 0.3;
        b.cyl(0.1, 0.075, 0.2, C.steel, x, y, z, { sides: 9 });
        b.blob(0.15, pick([C.pink, C.sun, C.blush, C.paper, C.red]), x, y + 0.29, z);
      }
    }
  };

  const home = (w) => {
    b.box(w * 0.8, 1.85, 0.06, C.sage, 0, 0.1, 0.02);
    for (let i = 0; i < 9; i++) t.box(0.02, 1.8, 0.01, C.ink, -w * 0.36 + i * w * 0.09, 0.12, 0.06);
    b.box(0.24, 0.32, 0.1, C.red, w * 0.43, 1.1, 0.05);
    sign(b, '24', 0.3, 0.22, -w * 0.43, 1.65, 0.05, { bg: C.blue, fg: C.paper });
    plant(-w * 0.42, 0.12, 0.35, 1.5, C.blush);
  };

  // ---- Ground: a slab of street, cut out like a slice of cake
  b.box(17, 0.6, 13.6, C.soil, 0, -0.8, -0.7);
  b.box(17.1, 0.25, 13.7, C.road, 0, -0.25, -0.7);
  b.box(17.1, 0.12, 4.4, C.pave, 0, 0, -5.35);
  b.box(4.3, 0.12, 9.3, C.pave, -6.4, 0, 1.5);
  b.box(12.9, 0.15, 0.2, C.curb, 2.1, 0, -3.1);
  b.box(0.2, 0.15, 9.1, C.curb, -4.2, 0, 1.5);
  for (let x = -4; x < 8.4; x += 0.8) t.box(0.018, 0.01, 1.4, C.wood, x, 0.121, -3.95);
  t.box(12.5, 0.01, 0.018, C.wood, 2.1, 0.121, -3.95);
  for (let z = -2.6; z < 6; z += 0.8) t.box(1.3, 0.01, 0.018, C.wood, -5, 0.121, z);
  for (let i = 0; i < 6; i++) t.box(0.42, 0.01, 2.1, C.paper, 4 + i * 0.75, 0.003, -1.8);
  for (let i = 0; i < 5; i++) t.box(0.9, 0.01, 0.14, C.paper, -1.8 + i * 2.1, 0.003, 2.2);
  for (let i = 0; i < 46; i++) t.box(rnd(0.1, 0.35), 0.01, 0.02, C.ink, rnd(-3.8, 8), 0.004, rnd(-2.6, 5.8), { rot: [0, rnd(-0.3, 0.3), 0] });
  for (let i = 0; i < 34; i++) {
    t.box(rnd(0.15, 0.4), 0.025, 0.01, C.ink, rnd(-8, 8), rnd(-0.72, -0.32), 6.105);
    t.box(0.01, 0.025, rnd(0.15, 0.4), C.ink, 8.505, rnd(-0.72, -0.32), rnd(-7, 5.6));
  }
  for (let i = 0; i < 8; i++) b.blob(rnd(0.09, 0.16), C.cream, rnd(-8, 8), rnd(-0.62, -0.42), 6.1, { scale: [1.4, 0.8, 0.4] });

  // ---- Back row, facing the viewer
  b.at(-2.6, 0.02, -4.7, 0, () => house({ w: 3.5, d: 2.7, floors: 2, wall: C.butter, trim: C.teal, shutter: C.teal, roof: 'gable', shop: cafe, flower: C.pink }));
  b.at(0.62, 0.02, -4.7, 0, () => house({ w: 2.75, d: 2.7, floors: 3, wall: C.sky, trim: C.blue, shutter: null, roof: 'flat', shop: home, flower: C.sun }));
  b.at(3.95, 0.02, -4.7, 0, () => house({ w: 3.75, d: 2.7, floors: 1, wall: C.cream, trim: C.pink, shutter: C.pink, roof: 'gable', shop: books, flower: C.blush }));
  b.at(7.15, 0.02, -4.7, 0, () => house({ w: 2.5, d: 2.7, floors: 2, wall: C.sage, trim: C.leafDark, shutter: C.cream, roof: 'flat', shop: florist, flower: C.red, side: 1 }));
  // ---- Side row, facing the crossing
  b.at(-6, 0.02, -0.6, Math.PI / 2, () => house({ w: 3, d: 2.4, floors: 2, wall: C.blush, trim: C.pink, shutter: C.cream, roof: 'flat', shop: home, flower: C.pink }));
  b.at(-6, 0.02, 2.75, Math.PI / 2, () => house({ w: 3.4, d: 2.4, floors: 1, wall: C.clay, trim: C.cream, shutter: C.teal, roof: 'gable', shop: banhMi, flower: C.sun, side: -1 }));

  // Bougainvillea spilling over the corner
  const vine = [[-4.7, 2.5, -4.3], [-4.6, 3.2, -4.35], [-4.3, 3.75, -4.4], [-4.75, 1.9, -4.25], [-4.55, 4.3, -4.45], [-4.3, 4.85, -4.5], [-3.85, 4.15, -4.5]];
  b.tube([[-4.55, 0.1, -4.2], [-4.6, 1.2, -4.25], [-4.45, 2.2, -4.2], [-4.4, 4.4, -4.5]], 0.07, C.wood);
  for (const [x, y, z] of vine) {
    const id = newId();
    b.blob(rnd(0.36, 0.5), C.pink, x, y, z, { id });
    b.blob(rnd(0.22, 0.32), C.blush, x + rnd(-0.2, 0.25), y + rnd(0.1, 0.25), z + 0.24);
    b.blob(0.2, C.leaf, x + rnd(-0.35, 0.35), y - 0.25, z + 0.12);
  }

  // Street tree
  b.tube([[-4.95, 0.1, 5], [-4.85, 1.2, 4.95], [-5, 2.3, 5], [-4.7, 3.3, 4.9]], 0.17, C.wood);
  b.tube([[-4.95, 1.9, 5], [-4.4, 2.6, 5.2], [-4.1, 3.1, 5.25]], 0.09, C.wood);
  b.cyl(0.55, 0.6, 0.16, C.cream, -4.95, 0.1, 5, { sides: 8 });
  for (const [x, y, z, r, c] of [[-4.8, 4, 4.9, 1.05, C.leaf], [-5.5, 3.6, 5.1, 0.75, C.leafDark], [-4, 3.6, 5.2, 0.7, C.leaf], [-4.6, 3.45, 5.7, 0.6, C.leafDark], [-4.5, 4.9, 4.7, 0.7, C.leaf], [-4.1, 4.3, 4.3, 0.6, C.leafDark]]) b.blob(r, c, x, y, z);

  // Café seating
  table(-3.4, -2.75 - 0.9);
  stool(-4.05, -3.55, C.red); stool(-2.8, -3.35, C.red); stool(-3.35, -2.98, C.blue);
  table(-0.95, -3.7);
  stool(-0.6, -3.12, C.blue); stool(-1.25, -3.12, C.red);

  // Menu board
  b.at(-0.1, 0.12, -3.4, 0.35, () => {
    b.box(0.62, 0.95, 0.06, C.wood, 0, 0, 0, { rot: [-0.16, 0, 0] });
    b.box(0.62, 0.9, 0.05, C.wood, 0, 0, -0.26, { rot: [0.2, 0, 0] });
    sign(b, 'small talk|hôm nay', 0.5, 0.72, 0, 0.5, 0.05, { rot: [-0.16, 0, 0], bg: C.ink, fg: C.sun });
  });

  // Power pole and the tangle of wires every alley has
  b.cyl(0.1, 0.14, 7.2, C.steel, 2.35, 0.1, -3.35, { sides: 9 });
  b.box(1.5, 0.1, 0.1, C.wood, 2.35, 6.7, -3.35);
  b.box(1.1, 0.1, 0.1, C.wood, 2.35, 6.2, -3.35);
  b.box(0.4, 0.55, 0.3, C.steel, 2.35, 4.9, -3.12);
  for (let i = 0; i < 4; i++) {
    const x = 1.75 + i * 0.4, y = 6.85 - (i % 2) * 0.5;
    b.cyl(0.05, 0.06, 0.14, C.cream, x, y - 0.05, -3.35);
    b.tube([[x, y, -3.35], [x + 3, y - 0.85 - i * 0.12, -3.8], [7.9 + i * 0.12, 5.9 - i * 0.12, -4.62]], 0.018, C.ink);
    b.tube([[x, y, -3.35], [x - 3.6, y - 1.1 - i * 0.14, -2.7], [-5.98, 5.6 - i * 0.16, -1.7 + i * 0.12]], 0.018, C.ink);
  }
  b.add(new THREE.TorusGeometry(0.3, 0.035, 6, 20), C.ink, { pos: [2.55, 5.9, -3.2], rot: [0, 0.3, 0] });

  // Festoon bulbs from the pole to the bánh mì shop
  const p0 = new THREE.Vector3(2.35, 5.2, -3.35), p1 = new THREE.Vector3(-5.9, 3.95, 3.9);
  const sag = (k) => { const v = p0.clone().lerp(p1, k); v.y -= Math.sin(k * Math.PI) * 0.9; return v; };
  b.tube([0, 0.2, 0.4, 0.6, 0.8, 1].map((k) => sag(k).toArray()), 0.014, C.ink);
  for (let i = 1; i < 15; i++) { const v = sag(i / 15); b.add(new THREE.SphereGeometry(0.085, 10, 8), C.glassLit, { pos: [v.x, v.y - 0.1, v.z] }); }

  // Street sign
  b.cyl(0.05, 0.05, 2.5, C.steel, -4.05, 0.1, -2.95);
  b.box(1.35, 0.36, 0.06, C.blue, -4.05, 2.25, -2.91);
  sign(b, 'Ngõ Bậc Thang', 1.28, 0.3, -4.05, 2.43, -2.87, { bg: C.blue, fg: C.paper });

  // Parked scooter
  b.at(1.45, 0, -2.45, 0.2, () => {
    for (const x of [-0.58, 0.58]) {
      b.add(new THREE.TorusGeometry(0.25, 0.075, 8, 20), C.ink, { pos: [x, 0.32, 0] });
      b.cyl(0.12, 0.12, 0.08, C.steel, x, 0.28, 0, { rot: [Math.PI / 2, 0, 0] });
    }
    b.blob(0.3, C.pink, -0.42, 0.62, 0, { scale: [1.5, 0.85, 0.75] });
    b.box(0.6, 0.1, 0.28, C.pink, 0.08, 0.34, 0);
    b.box(0.1, 0.72, 0.4, C.pink, 0.46, 0.36, 0, { rot: [0, 0, 0.28] });
    b.box(0.82, 0.13, 0.27, C.wood, -0.36, 0.86, 0);
    b.tube([[0.4, 0.95, 0], [0.34, 1.2, 0], [0.32, 1.24, 0]], 0.04, C.ink);
    b.tube([[0.22, 1.24, -0.32], [0.34, 1.26, 0], [0.22, 1.24, 0.32]], 0.035, C.ink);
    b.blob(0.11, C.sun, 0.45, 1.16, 0);
    b.box(0.34, 0.3, 0.34, C.cream, -0.85, 0.95, 0);
  });

  // Bicycle against the kerb
  b.at(-3.75, 0, 2.6, Math.PI / 2 + 0.08, () => {
    for (const x of [-0.52, 0.52]) {
      b.add(new THREE.TorusGeometry(0.34, 0.03, 6, 24), C.ink, { pos: [x, 0.37, 0] });
      for (let i = 0; i < 3; i++) t.box(0.012, 0.64, 0.012, C.ink, x, 0.05, 0, { rot: [0, 0, (i * Math.PI) / 3] });
    }
    const frame = [[[-0.52, 0.37, 0], [-0.2, 0.82, 0]], [[-0.52, 0.37, 0], [0, 0.35, 0]], [[0, 0.35, 0], [-0.22, 0.9, 0]], [[0, 0.35, 0], [0.38, 0.84, 0]], [[-0.2, 0.8, 0], [0.38, 0.84, 0]], [[0.52, 0.37, 0], [0.34, 1.02, 0]]];
    for (const [p, q] of frame) b.tube([p, q], 0.032, C.sun);
    b.box(0.26, 0.07, 0.13, C.wood, -0.23, 0.9, 0);
    b.tube([[0.28, 1.05, -0.24], [0.36, 1.03, 0], [0.28, 1.05, 0.24]], 0.025, C.ink);
    b.box(0.3, 0.24, 0.34, C.wood, 0.62, 0.8, 0);
    b.blob(0.13, C.pink, 0.58, 1.1, 0.05); b.blob(0.1, C.sun, 0.68, 1.08, -0.08);
  });

  // Hopscotch chalked on the road, 1 to 6: a street for climbing levels
  for (let i = 0; i < 6; i++) {
    const x = -2.3 + i * 0.62, z = 4.1 - i * 0.12;
    sign(b, String(i + 1), 0.56, 0.56, x, 0.03, z, { rot: [-Math.PI / 2, 0, 0], bg: i === 5 ? C.sun : i % 2 ? C.blush : C.paper });
  }
  b.cyl(0.42, 0.42, 0.02, C.steel, 2.3, 0, 0.6, { sides: 20 });
  for (let i = -2; i < 3; i++) t.box(0.5, 0.01, 0.02, C.ink, 2.3, 0.022, 0.6 + i * 0.12);

  // Cat asleep on the crossing-side wall
  b.at(-4.75, 0.12, 0.95, 0.9, () => {
    const id = newId();
    b.blob(0.24, C.clay, 0, 0.2, 0, { scale: [1.35, 0.85, 0.9], id });
    b.blob(0.17, C.clay, 0.33, 0.27, 0.05);
    for (const z of [-0.05, 0.15]) b.add(new THREE.ConeGeometry(0.06, 0.13, 4), C.clay, { pos: [0.34, 0.45, z] });
    b.tube([[-0.3, 0.12, 0], [-0.35, 0.1, 0.22], [-0.05, 0.08, 0.3]], 0.05, C.cream);
  });

  // Fruit cart
  b.at(4.7, 0, 3.6, -0.5, () => {
    b.box(1.9, 0.5, 0.95, C.teal, 0, 0.5, 0);
    b.box(2, 0.08, 1.05, C.wood, 0, 1, 0);
    for (const x of [-0.6, 0.6]) b.add(new THREE.TorusGeometry(0.3, 0.05, 8, 18), C.ink, { pos: [x, 0.36, 0.52] });
    for (const x of [-0.85, 0.85]) b.box(0.06, 1.15, 0.06, C.wood, x, 1.05, -0.42);
    for (const x of [-0.85, 0.85]) b.box(0.06, 1.15, 0.06, C.wood, x, 1.05, 0.42);
    b.add(new THREE.ConeGeometry(1.5, 0.6, 4), C.sun, { pos: [0, 2.48, 0], rot: [0, Math.PI / 4, 0], scale: [1, 1, 0.78] });
    const fruit = [C.clay, C.red, C.sun, C.leaf];
    for (let i = 0; i < 4; i++) for (let j = 0; j < 7; j++) b.blob(0.115, fruit[i], -0.68 + i * 0.45 + rnd(-0.12, 0.12), 1.16 + (j > 4 ? 0.14 : 0), -0.3 + (j % 5) * 0.15);
    sign(b, 'trái cây 20k', 1.5, 0.34, 0, 0.76, 0.485, { bg: C.teal, fg: C.sun });
    b.cyl(0.2, 0.26, 0.4, C.red, 1.45, 0, 0.2, { sides: 8 });
  });

  for (const [x, z, s, f] of [[-4.6, 4.45, 1.5, C.blush], [5.95, -3.4, 1.4, C.pink], [-7.6, -3.6, 1.6, C.blush], [8.05, -3.5, 1.2, C.sun]]) plant(x, 0.12, z, s, f);

  return finish();
}

function signTexture(text, ratio, bg, fg) {
  const H = 256, c = document.createElement('canvas');
  c.height = H; c.width = Math.round(H * ratio);
  const x = c.getContext('2d');
  x.fillStyle = bg; x.fillRect(0, 0, c.width, H);
  x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle';
  const lines = text.split('|');
  let s = (H / lines.length) * 0.78;
  const font = () => (x.font = `800 ${s}px "Baloo 2 Variable"`);
  font();
  const widest = Math.max(...lines.map((l) => x.measureText(l).width));
  s = Math.min(s, (s * c.width * 0.9) / widest);
  font();
  lines.forEach((l, i) => x.fillText(l, c.width / 2, H / 2 + (i - (lines.length - 1) / 2) * s * 1.05 + s * 0.08));
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}
