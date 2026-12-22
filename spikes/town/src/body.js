import * as THREE from 'three';
import { Batch, newId } from './batch.js';
import { C } from './palette.js';

export const HIP = 0.4, SHOULDER = 0.8;

export const YOU = { top: C.pink, collar: C.blush, legs: C.blue, shoes: C.paper, skin: '#f3c19d', hair: C.ink, bag: true };
export const MAGGIE = { top: C.leafDark, collar: C.cream, legs: C.ink, shoes: C.wood, skin: '#f7d3bb', hair: '#e9e2ee', skirt: C.sun, curls: true, glasses: true, book: true };

export function buildBody(look) {
  const part = (build) => { const b = new Batch({ bend: false }); build(b); return b.build(); };
  const ball = (b, r, c, x, y, z, o) => b.add(new THREE.SphereGeometry(r, 20, 14), c, { pos: [x, y, z], ...o });
  const limb = (b, r, len, c, o) => b.add(new THREE.CapsuleGeometry(r, len, 4, 10), c, o);
  return {
    torso: part((b) => {
      b.cyl(0.15, 0.22, 0.42, look.top, 0, 0.4, 0, { sides: 16 });
      b.cyl(0.1, 0.16, 0.08, look.collar, 0, 0.8, 0, { sides: 16 });
      if (look.skirt) b.cyl(0.21, 0.31, 0.34, look.skirt, 0, 0.14, 0, { sides: 14 });
      if (look.bag) {
        b.box(0.3, 0.34, 0.16, C.sun, 0, 0.45, -0.22);
        b.box(0.2, 0.14, 0.06, C.clay, 0, 0.48, -0.32);
      }
    }),
    head: part((b) => {
      const id = newId();
      ball(b, 0.25, look.skin, 0, 0.2, 0, { id });
      for (const s of [-1, 1]) {
        ball(b, 0.05, look.skin, s * 0.25, 0.17, 0, { id });
        ball(b, 0.027, C.ink, s * 0.09, 0.19, 0.232, { scale: [0.8, 1.4, 0.5] });
        ball(b, 0.036, C.blush, s * 0.155, 0.12, 0.196, { scale: [1, 0.6, 0.4], id });
        if (look.glasses) b.add(new THREE.TorusGeometry(0.068, 0.009, 6, 22), C.pink, { pos: [s * 0.09, 0.19, 0.25], rot: [0, s * 0.3, 0] });
      }
      if (look.glasses) b.box(0.05, 0.014, 0.014, C.pink, 0, 0.19, 0.262);
      const hair = newId();
      b.add(new THREE.SphereGeometry(0.285, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.52), look.hair, { pos: [0, 0.215, -0.025], rot: [-0.42, 0, 0], id: hair });
      if (look.curls) {
        for (const [x, y, z, r] of [[-0.24, 0.27, 0.02, 0.12], [0.24, 0.27, 0.02, 0.12], [-0.16, 0.43, 0.06, 0.13], [0.16, 0.43, 0.06, 0.13], [0, 0.48, 0.04, 0.14], [-0.2, 0.14, -0.14, 0.13], [0.2, 0.14, -0.14, 0.13], [0, 0.12, -0.2, 0.14], [0, 0.36, -0.2, 0.16]]) b.blob(r, look.hair, x, y, z);
        b.cyl(0.012, 0.012, 0.3, C.pink, 0.2, 0.42, -0.06, { rot: [0, 0, -0.9], sides: 6 }); // the pencil she keeps losing
      } else ball(b, 0.11, look.hair, 0, 0.5, -0.1, { id: hair });
    }),
    leg: part((b) => {
      limb(b, 0.075, 0.2, look.legs, { pos: [0, -0.17, 0] });
      b.box(0.14, 0.09, 0.24, look.shoes, 0, -HIP, 0.04);
    }),
    arm: part((b) => {
      limb(b, 0.058, 0.2, look.top, { pos: [0, -0.13, 0] });
      ball(b, 0.06, look.skin, 0, -0.3, 0);
    }),
    book: look.book && part((b) => {
      b.box(0.2, 0.05, 0.26, C.red, 0, -0.34, 0.08);
      b.box(0.18, 0.03, 0.24, C.paper, 0.01, -0.325, 0.085);
    }),
  };
}
