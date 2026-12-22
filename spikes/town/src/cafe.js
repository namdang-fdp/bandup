import * as THREE from 'three';
import { newId, pick, rnd } from './batch.js';
import { C, kit } from './town.js';

// The room sits far down -z, past the camera's far plane, so neither place ever draws the other.
export const CAFE_Z = -200;

export function buildCafe() {
  const { b, t, sign, strokes, plant, stool, finish } = kit();
  const W = 9, D = 7, H = 3.3;

  const wall = (x0, x1, y0, y1, z, color) => b.box(x1 - x0, y1 - y0, 0.16, color, (x0 + x1) / 2, y0, z);
  // A window you can really see the sky through
  const frame = (x, w, y, h, z) => {
    for (const s of [-1, 1]) b.box(0.1, h + 0.1, 0.24, C.teal, x + (s * w) / 2, y - 0.05, z);
    b.box(w + 0.1, 0.1, 0.24, C.teal, x, y + h, z);
    b.box(w + 0.3, 0.09, 0.42, C.wood, x, y - 0.09, z);
    b.box(0.06, h, 0.08, C.teal, x, y, z);
    b.box(w, 0.06, 0.08, C.teal, x, y + h * 0.66, z);
  };

  const chair = (x, z, ry, c) => b.at(x, 0, z, ry, () => {
    b.box(0.46, 0.07, 0.44, c, 0, 0.44, 0);
    for (const dx of [-0.18, 0.18]) for (const dz of [-0.17, 0.17]) b.box(0.05, 0.44, 0.05, C.wood, dx, 0, dz);
    for (const dx of [-0.19, 0.19]) b.box(0.05, 0.52, 0.05, C.wood, dx, 0.5, -0.2);
    b.box(0.44, 0.2, 0.05, c, 0, 0.8, -0.2);
  });

  // The phin: a little drip filter over a glass
  const phin = (x, y, z) => {
    b.cyl(0.065, 0.055, 0.15, C.wood, x, y, z);
    b.cyl(0.095, 0.095, 0.02, C.steel, x, y + 0.15, z);
    b.cyl(0.065, 0.065, 0.1, C.steel, x, y + 0.17, z);
  };

  const table = (x, z) => {
    b.cyl(0.46, 0.46, 0.06, C.wood, x, 0.72, z, { sides: 20 });
    b.cyl(0.05, 0.05, 0.7, C.ink, x, 0.03, z);
    b.cyl(0.26, 0.3, 0.04, C.ink, x, 0, z, { sides: 16 });
    phin(x - 0.16, 0.78, z + 0.12);
    phin(x + 0.17, 0.78, z - 0.1);
    b.cyl(0.04, 0.05, 0.13, C.teal, x, 0.78, z);
    b.blob(0.07, pick([C.pink, C.sun]), x, 0.98, z);
  };

  b.at(0, 0, CAFE_Z, 0, () => {
    // Cement tiles, gạch bông
    b.box(W, 0.2, D, C.cream, 0, -0.2, 0);
    const s = 0.5;
    for (let i = 0; i < W / s; i++) for (let j = 0; j < D / s; j++) {
      const x = -W / 2 + (i + 0.5) * s, z = -D / 2 + (j + 0.5) * s, odd = (i + j) % 2;
      if (odd) t.box(s, 0.006, s, C.sage, x, 0, z);
      t.box(0.23, 0.01, 0.23, odd ? C.cream : C.teal, x, 0, z, { rot: [0, Math.PI / 4, 0] });
      t.box(0.09, 0.014, 0.09, odd ? C.pink : C.sun, x, 0, z);
      t.box(s, 0.008, 0.014, C.wood, x, 0, z - s / 2);
      t.box(0.014, 0.008, s, C.wood, x - s / 2, 0, z);
    }

    // Back wall
    wall(-W / 2, W / 2, 0, H, -D / 2 - 0.08, C.butter);
    b.box(W, 1, 0.05, C.teal, 0, 0, -D / 2 + 0.02);
    b.box(W, 0.07, 0.1, C.cream, 0, 1, -D / 2 + 0.03);
    b.at(0, 0, -D / 2, 0, () => strokes(16, -W / 2 + 0.3, W / 2 - 0.4, 1.3, H - 0.3, 0.012));
    // Front wall: two windows and the door back to the alley
    const f = D / 2 + 0.08;
    wall(-W / 2, W / 2, 2.35, H, f, C.butter);
    wall(-W / 2, -3.9, 0, 2.35, f, C.butter);
    wall(-3.9, -1.5, 0, 0.85, f, C.teal);
    wall(-1.5, -0.9, 0, 2.35, f, C.butter);
    wall(-0.9, 1.5, 0, 0.85, f, C.teal);
    wall(1.5, 2.3, 0, 2.35, f, C.butter);
    wall(3.4, W / 2, 0, 2.35, f, C.butter);
    frame(-2.7, 2.4, 0.85, 1.5, f);
    frame(0.3, 2.4, 0.85, 1.5, f);
    for (const x of [2.32, 3.38]) b.box(0.1, 2.35, 0.24, C.teal, x, 0, f);
    b.box(1.16, 0.1, 0.24, C.teal, 2.85, 2.3, f);
    b.box(1, 2.22, 0.07, C.teal, 2.85, 0, f);
    b.box(0.66, 1.1, 0.1, C.glassLit, 2.85, 0.92, f);
    b.blob(0.055, C.sun, 2.46, 1, f - 0.1);
    b.box(1.1, 0.03, 0.6, C.clay, 2.85, 0, D / 2 - 0.4);
    // Side walls, one window on the left
    const side = (sx, build) => b.at((sx * W) / 2, 0, 0, (-sx * Math.PI) / 2, build);
    side(1, () => {
      wall(-D / 2, D / 2, 0, H, -0.08, C.butter);
      b.box(D, 1, 0.05, C.teal, 0, 0, 0.02);
      b.box(D, 0.07, 0.1, C.cream, 0, 1, 0.03);
      strokes(9, -D / 2 + 0.3, D / 2 - 0.4, 1.3, H - 0.3, 0.012);
      const art = [[-2.2, 0.8, 0.95, C.pink, C.sun], [-1.15, 0.62, 0.72, C.sky, C.leaf], [2.5, 0.8, 0.6, C.sage, C.clay]];
      for (const [x, w, h, bg, fg] of art) {
        b.box(w, h, 0.06, C.wood, x, 1.55, 0.04);
        b.box(w - 0.14, h - 0.14, 0.03, bg, x, 1.62, 0.07);
        b.cyl(0.13, 0.13, 0.02, fg, x + 0.08, 1.62 + h * 0.4, 0.1, { rot: [Math.PI / 2, 0, 0] });
        b.box(w - 0.14, h * 0.24, 0.03, C.paper, x, 1.62, 0.08);
      }
    });
    side(-1, () => {
      wall(-D / 2, D / 2, 2.35, H, -0.08, C.butter);
      wall(-D / 2, D / 2, 0, 0.85, -0.08, C.teal);
      wall(-D / 2, -1.3, 0.85, 2.35, -0.08, C.butter);
      wall(1.3, D / 2, 0.85, 2.35, -0.08, C.butter);
      frame(0, 2.6, 0.85, 1.5, -0.08);
    });

    // Ceiling, beams and the fan's post (the blades are a separate, turning mesh)
    b.box(W + 0.3, 0.14, D + 0.3, C.cream, 0, H, 0);
    for (let x = -3.6; x <= 3.7; x += 1.8) b.box(0.18, 0.2, D, C.wood, x, H - 0.2, 0);
    b.cyl(0.03, 0.03, 0.5, C.ink, -0.6, H - 0.55, 0.3);
    for (const [x, z] of [[-3, 1.7], [-3, -0.9], [0.4, 1.9], [2, -1.5], [3.4, -1.5]]) {
      b.cyl(0.012, 0.012, 0.85, C.ink, x, H - 0.95, z);
      b.cyl(0.06, 0.28, 0.24, C.pink, x, H - 1.16, z, { sides: 18 });
      b.add(new THREE.SphereGeometry(0.11, 14, 10), C.glassLit, { pos: [x, H - 1.17, z] });
    }

    // Counter
    b.box(3.7, 1.02, 0.7, C.wood, 2.3, 0, -1.55);
    b.box(3.9, 0.08, 0.84, C.cream, 2.3, 1.02, -1.55);
    for (let i = 0; i < 9; i++) t.box(0.02, 0.9, 0.01, C.ink, 0.7 + i * 0.4, 0.05, -1.19);
    b.box(1.05, 0.42, 0.5, C.paper, 1.15, 1.1, -1.5);
    b.box(0.95, 0.3, 0.03, C.glassLit, 1.15, 1.15, -1.24);
    for (let i = 0; i < 4; i++) b.blob(0.075, pick([C.clay, C.wood, C.blush]), 0.83 + i * 0.21, 1.22, -1.2);
    for (let i = 0; i < 4; i++) phin(2.05 + i * 0.26, 1.1, -1.4);
    b.box(0.42, 0.3, 0.34, C.ink, 3.55, 1.1, -1.5);
    b.box(0.36, 0.2, 0.04, C.sky, 3.55, 1.3, -1.34, { rot: [-0.3, 0, 0] });
    for (const x of [1.3, 2.2, 3.1]) stool(x, -0.75, C.red, 0);
    // Shelves behind it
    for (const y of [1.35, 1.95]) {
      b.box(2.5, 0.07, 0.32, C.wood, 3, y, -3.32);
      for (let x = 1.9; x < 4.15; x += 0.27) {
        const c = pick([C.teal, C.pink, C.sun, C.clay, C.cream, C.sage]);
        if (rnd() > 0.35) { b.cyl(0.085, 0.085, 0.24, c, x, y + 0.07, -3.3); b.cyl(0.09, 0.09, 0.05, C.wood, x, y + 0.31, -3.3); }
        else b.cyl(0.07, 0.05, 0.12, c, x, y + 0.07, -3.3);
      }
    }
    b.box(1.95, 1.4, 0.07, C.wood, 0.55, 1.4, -3.43);
    sign(b, 'cà phê sữa đá  25k|bạc xỉu  28k|trà đá  5k|small talk  0đ', 1.8, 1.25, 0.55, 2.1, -3.38, { bg: C.ink, fg: C.sun });

    // Seating
    table(-3, 1.7); chair(-3.75, 1.7, Math.PI / 2, C.pink); chair(-2.25, 1.7, -Math.PI / 2, C.teal);
    table(-3, -0.9); chair(-3.75, -0.9, Math.PI / 2, C.sun); chair(-2.25, -0.9, -Math.PI / 2, C.pink);
    table(0.4, 1.9); chair(-0.35, 1.9, Math.PI / 2, C.teal); chair(1.15, 1.9, -Math.PI / 2, C.sun);

    // Bookcase and a radio
    b.box(2, 2.1, 0.42, C.wood, -3.2, 0, -3.2);
    for (let r = 0; r < 4; r++) {
      b.box(1.84, 0.42, 0.04, C.glass, -3.2, 0.1 + r * 0.5, -2.98);
      for (let x = -4.05; x < -2.36; x += 0.115) if (rnd() > 0.12) b.box(0.09, rnd(0.26, 0.4), 0.14, pick([C.teal, C.sun, C.red, C.blue, C.sage, C.cream, C.pink]), x, 0.1 + r * 0.5, -2.93);
    }
    b.box(0.5, 0.3, 0.2, C.red, -3.65, 2.1, -3.2);
    b.cyl(0.09, 0.09, 0.03, C.cream, -3.77, 2.2, -3.09, { rot: [Math.PI / 2, 0, 0] });
    b.tube([[-3.45, 2.38, -3.2], [-3.3, 2.75, -3.2]], 0.012, C.ink);
    plant(-2.7, 2.1, -3.2, 1.2, C.pink);
    for (const [x, z, k, c] of [[-1.2, -3.05, 2.2, null], [4.05, 2.9, 2, C.blush], [-4.1, 2.95, 1.7, null], [1.9, 3.15, 1.2, C.sun]]) plant(x, 0, z, k, c);
    for (const x of [-3.5, -2.7, -1.9, -0.3, 0.9]) plant(x, 0.86, 3.6, 0.55, pick([C.pink, C.sun, C.red]));

    // What the windows look onto
    for (const [x, y, z, r, c] of [[-3.6, 0.7, 6, 0.8, C.pink], [-2.6, 0.5, 6.4, 0.7, C.leaf], [-0.6, 0.6, 6.3, 0.75, C.leafDark], [0.9, 0.55, 6.1, 0.65, C.blush], [-7, 0.8, -1.2, 0.9, C.leaf], [-7.3, 1.1, 0.4, 0.8, C.leafDark], [-6.9, 0.7, 1.5, 0.7, C.sun]]) b.blob(r, c, x, y, z);
  });
  const made = finish();
  return {
    signs: made.signs, solid: made.inked,
    inked: splitWalls(made.inked, W, D), glow: splitWalls(made.glow, W, D), ticks: splitWalls(made.ticks, W, D),
  };
}

// Doll's house: sort triangles into the room itself and its four walls (with whatever is on or
// beyond them), so the wall between the camera and you can be hidden.
export const WALLS = {
  room: () => false,
  front: (c) => c.z > CAFE_Z + 3.5,
  back: (c) => c.z < CAFE_Z - 3.5,
  right: (c) => c.x > 4.5,
  left: (c) => c.x < -4.5,
};
function splitWalls(g, W, D) {
  const p = g.attributes.position, sides = { room: [], front: [], back: [], right: [], left: [] };
  const mid = (get, i) => (get.call(p, i) + get.call(p, i + 1) + get.call(p, i + 2)) / 3;
  for (let i = 0; i < p.count; i += 3) {
    const x = mid(p.getX, i), y = mid(p.getY, i), z = mid(p.getZ, i) - CAFE_Z;
    const side = y < 0.02 ? 'room' : z > D / 2 - 0.12 ? 'front' : z < -D / 2 + 0.12 ? 'back' : x > W / 2 - 0.12 ? 'right' : x < -W / 2 + 0.12 ? 'left' : 'room';
    sides[side].push(i, i + 1, i + 2);
  }
  return Object.fromEntries(Object.entries(sides).map(([side, index]) => {
    const part = new THREE.BufferGeometry();
    for (const k in g.attributes) part.setAttribute(k, g.attributes[k]);
    part.setIndex(index);
    return [side, part];
  }));
}

export function fanBlades() {
  const { b } = kit();
  b.bend = false;
  const id = newId();
  b.cyl(0.12, 0.1, 0.12, C.ink, 0, -0.06, 0);
  for (let i = 0; i < 4; i++) b.at(0, 0, 0, (i * Math.PI) / 2, () => b.box(0.95, 0.03, 0.2, C.wood, 0.6, 0, 0, { id }));
  return b.build();
}
