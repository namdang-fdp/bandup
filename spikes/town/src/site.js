import * as THREE from 'three';
import { newId } from './batch.js';
import { C } from './palette.js';
import { kit } from './town.js';

const at = (b, build) => b.at(-6.5, 0.12, -5.3, 0, build);

export function buildTarp() {
  const { b, sign, finish } = kit();
  at(b, () => {
    const id = newId();
    b.blob(1, C.blue, -0.05, 0.42, 0, { scale: [1, 1.1, 0.5], id });
    b.blob(0.7, C.blue, 0.45, 0.35, 0, { scale: [0.8, 0.95, 0.66], id });
    for (const x of [-0.55, 0.1, 0.6]) b.tube([[x, 0, 0.62], [x + 0.03, 0.75, 0.52], [x + 0.02, 1.32 - Math.abs(x) * 0.3, 0], [x, 0.75, -0.52], [x, 0, -0.62]], 0.018, C.cream);
    for (const [x, z] of [[-0.95, 0.75], [0.98, 0.72], [1.02, -0.6]]) {
      b.box(0.3, 0.04, 0.3, C.clay, x, 0, z);
      b.cyl(0.03, 0.11, 0.42, C.clay, x, 0.04, z, { sides: 10 });
      b.cyl(0.062, 0.08, 0.1, C.paper, x, 0.2, z, { sides: 10 });
    }
    b.at(0.05, 0, 0.98, 0, () => {
      for (const x of [-0.42, 0.42]) b.box(0.06, 0.95, 0.06, C.wood, x, 0, 0);
      b.box(1.1, 0.42, 0.05, C.sun, 0, 0.5, 0.04);
      sign(b, 'mai mở nha', 1.02, 0.36, 0, 0.71, 0.075, { bg: C.sun });
    });
  });
  return finish();
}

export function buildSurprise() {
  const { b, t, sign, finish } = kit();
  at(b, () => {
    const wheel = (x, z, r) => {
      b.add(new THREE.TorusGeometry(r, 0.032, 6, 26), C.ink, { pos: [x, r + 0.03, z] });
      for (let i = 0; i < 4; i++) t.box(0.012, r * 1.9, 0.012, C.ink, x, 0.045, z, { rot: [0, 0, (i * Math.PI) / 4] });
      b.cyl(0.05, 0.05, 0.08, C.steel, x, r - 0.01, z, { rot: [Math.PI / 2, 0, 0] });
    };
    wheel(0.42, 0.46, 0.33); wheel(0.42, -0.46, 0.33); wheel(-0.68, 0, 0.33);
    const bar = (points, c = C.teal, r = 0.026) => b.tube(points, r, c);
    for (const z of [-0.36, 0.36]) {
      bar([[0.05, 0.42, z], [0.95, 0.3, z]]);
      bar([[0.05, 0.42, z], [0.02, 1.1, z]]);
      // Canopy ribs
      bar([[0, 1.05, z], [0.05, 1.62, z], [0.5, 1.78, z], [0.92, 1.6, z]], C.wood, 0.02);
    }
    bar([[0.42, 0.36, -0.46], [0.42, 0.36, 0.46]]);
    bar([[-0.68, 0.36, 0], [-0.5, 0.95, 0]]); bar([[-0.68, 0.36, 0], [0.05, 0.42, 0]]); bar([[-0.52, 0.85, 0], [0.02, 0.75, 0]]);
    bar([[0.0, 1.12, -0.42], [-0.06, 1.16, 0], [0.0, 1.12, 0.42]], C.ink);
    b.box(0.24, 0.07, 0.17, C.wood, -0.52, 0.95, 0);
    // The passenger's bench
    b.box(0.52, 0.12, 0.7, C.pink, 0.36, 0.48, 0);
    b.box(0.1, 0.52, 0.7, C.pink, 0.08, 0.58, 0, { rot: [0, 0, 0.14] });
    b.box(0.34, 0.04, 0.62, C.wood, 0.92, 0.2, 0);
    // Canopy with a scalloped edge
    const stripe = [C.sun, C.cream];
    for (let i = 0; i < 6; i++) {
      const z = -0.37 + i * 0.148;
      b.box(0.5, 0.035, 0.148, stripe[i % 2], 0.26, 1.7, z, { rot: [0, 0, 0.32] });
      b.box(0.5, 0.035, 0.148, stripe[i % 2], 0.71, 1.7, z, { rot: [0, 0, -0.38] });
      b.cyl(0.074, 0.074, 0.03, stripe[i % 2], 0.95, 1.55, z, { rot: [0, 0, Math.PI / 2] });
    }
    b.blob(0.09, C.pink, -0.02, 1.2, 0.4); b.blob(0.07, C.blush, 0.02, 1.27, 0.34); b.blob(0.06, C.leaf, -0.04, 1.12, 0.45);
    sign(b, 'xích lô Mơ', 0.62, 0.2, -0.28, 0.62, 0.05, { bg: C.teal, fg: C.cream });
  });
  return finish();
}
