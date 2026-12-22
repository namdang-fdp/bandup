import * as THREE from 'three';
import { Batch, createRandom, newId } from './batch';
import { C } from './palette';

export const HIP = 0.4;
export const SHOULDER = 0.8;

/** The player's body in the parts that move, each around its own joint. */
export function buildBody() {
    const random = createRandom(1);
    const part = (build: (batch: Batch) => void) => {
        const batch = new Batch(random, { bend: false });
        build(batch);
        return batch.build();
    };
    const ball = (r: number) => new THREE.SphereGeometry(r, 20, 14);
    const limb = (r: number) => new THREE.CapsuleGeometry(r, 0.2, 4, 10);

    return {
        torso: part((b) => {
            b.cyl(0.15, 0.22, 0.42, C.pink, 0, 0.4, 0, { sides: 16 });
            b.cyl(0.1, 0.16, 0.08, C.blush, 0, 0.8, 0, { sides: 16 });
            b.box(0.3, 0.34, 0.16, C.sun, 0, 0.45, -0.22);
            b.box(0.2, 0.14, 0.06, C.clay, 0, 0.48, -0.32);
        }),
        head: part((b) => {
            const face = newId();
            b.add(ball(0.25), C.skin, { pos: [0, 0.2, 0], id: face });
            for (const side of [-1, 1]) {
                b.add(ball(0.05), C.skin, {
                    pos: [side * 0.25, 0.17, 0],
                    id: face,
                });
                b.add(ball(0.027), C.ink, {
                    pos: [side * 0.09, 0.19, 0.232],
                    scale: [0.8, 1.4, 0.5],
                });
                b.add(ball(0.036), C.blush, {
                    pos: [side * 0.155, 0.12, 0.196],
                    scale: [1, 0.6, 0.4],
                    id: face,
                });
            }
            const hair = newId();
            b.add(
                new THREE.SphereGeometry(
                    0.285,
                    22,
                    14,
                    0,
                    Math.PI * 2,
                    0,
                    Math.PI * 0.52,
                ),
                C.ink,
                { pos: [0, 0.215, -0.025], rot: [-0.42, 0, 0], id: hair },
            );
            b.add(ball(0.11), C.ink, { pos: [0, 0.5, -0.1], id: hair });
        }),
        leg: part((b) => {
            b.add(limb(0.075), C.blue, { pos: [0, -0.17, 0] });
            b.box(0.14, 0.09, 0.24, C.paper, 0, -HIP, 0.04);
        }),
        arm: part((b) => {
            b.add(limb(0.058), C.pink, { pos: [0, -0.13, 0] });
            b.add(ball(0.06), C.skin, { pos: [0, -0.3, 0] });
        }),
    };
}
