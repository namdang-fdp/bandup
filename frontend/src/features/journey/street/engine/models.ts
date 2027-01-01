/** Bu in the parts that move, looking towards +z, and what other models are made with. */
import {
    CapsuleGeometry,
    ExtrudeGeometry,
    Shape,
    SphereGeometry,
    TorusGeometry,
} from 'three';
import { Batch, createRandom } from '@/features/town/engine/batch';

export const make = (build: (batch: Batch) => void, seed = 1) => {
    const batch = new Batch(createRandom(seed), { bend: false });
    build(batch);
    return batch.build();
};
export const ball = (r: number, fine = 16) =>
    new SphereGeometry(r, fine, Math.round(fine * 0.7));

export const INK = '#351d2d';
export const WHITE = '#fffaf7';
export const PINK = '#ba4374';
export const BLUSH = '#f2a3c0';

export function heart(size: number) {
    const shape = new Shape();
    shape.moveTo(0, -size);
    shape.bezierCurveTo(
        -size * 1.7,
        size * 0.3,
        -size,
        size * 1.2,
        0,
        size * 0.4,
    );
    shape.bezierCurveTo(size, size * 1.2, size * 1.7, size * 0.3, 0, -size);
    return new ExtrudeGeometry(shape, { depth: 0.02, bevelEnabled: false });
}

/** Heights of the joints. */
export const BU = { hip: 0.17, neck: 0.44, arm: 0.42, ear: 0.5 };

export function buildBu() {
    return {
        body: make((b) => {
            const id = b.add(ball(0.2, 20), WHITE, {
                pos: [0, 0.3, 0],
                scale: [1, 1.12, 0.88],
            });
            b.add(ball(0.12), '#ffe3ea', {
                pos: [0, 0.29, 0.085],
                scale: [1, 1.1, 0.85],
                id,
            });
            b.add(ball(0.08, 10), WHITE, { pos: [0, 0.24, -0.19] });
        }),
        head: make((b) => {
            const id = b.add(ball(0.32, 26), WHITE, {
                pos: [0, 0.25, 0],
                scale: [1.06, 0.92, 0.9],
            });
            for (const side of [-1, 1]) {
                b.add(ball(0.045, 12), INK, {
                    pos: [side * 0.115, 0.27, 0.268],
                    scale: [0.85, 1.3, 0.5],
                });
                b.add(ball(0.014, 8), WHITE, {
                    pos: [side * 0.115 + 0.014, 0.297, 0.292],
                });
                b.add(ball(0.058, 12), BLUSH, {
                    pos: [side * 0.21, 0.175, 0.216],
                    scale: [1, 0.62, 0.4],
                    id,
                });
            }
            b.add(heart(0.036), PINK, { pos: [0, 0.195, 0.283] });
        }),
        smile: make((b) => {
            for (const side of [-1, 1])
                b.add(new TorusGeometry(0.026, 0.009, 5, 10, Math.PI), INK, {
                    pos: [side * 0.026, 0.152, 0.281],
                    rot: [0, 0, Math.PI],
                });
        }),
        gasp: make((b) => {
            b.add(ball(0.034, 12), INK, {
                pos: [0, 0.128, 0.272],
                scale: [0.8, 1.2, 0.5],
            });
        }),
        /** One ear is white, the other pink: that is how you know it is Bu. */
        ears: ([-1, 1] as const).map((side) =>
            make((b) => {
                const id = b.add(
                    new CapsuleGeometry(0.072, 0.3, 6, 12),
                    side > 0 ? PINK : WHITE,
                    { pos: [0, 0.2, 0], scale: [1, 1, 0.62] },
                );
                if (side < 0)
                    b.add(new CapsuleGeometry(0.035, 0.22, 4, 8), '#ffd3e0', {
                        pos: [0, 0.18, 0.026],
                        scale: [1, 1, 0.7],
                        id,
                    });
            }),
        ),
        arm: make((b) => {
            const id = b.add(new CapsuleGeometry(0.052, 0.12, 4, 10), WHITE, {
                pos: [0, -0.09, 0],
            });
            b.add(ball(0.06, 12), WHITE, { pos: [0, -0.18, 0.01], id });
        }),
        leg: make((b) => {
            const id = b.add(new CapsuleGeometry(0.066, 0.06, 4, 10), WHITE, {
                pos: [0, -0.06, 0],
            });
            b.add(ball(0.08, 12), WHITE, {
                pos: [0, -0.125, 0.045],
                scale: [0.95, 0.6, 1.35],
                id,
            });
        }),
        torch: make((b) => {
            b.cyl(0.035, 0.035, 0.16, PINK, 0, -0.08, 0, {
                rot: [Math.PI / 2, 0, 0],
            });
            b.cyl(0.055, 0.04, 0.07, '#fbd452', 0, -0.035, 0.1, {
                rot: [Math.PI / 2, 0, 0],
            });
        }),
        sheet: make((b) => {
            b.add(ball(0.4, 16), '#fff4e6', {
                pos: [0, 0.34, 0],
                scale: [1.05, 0.95, 1],
            });
            b.cyl(0.42, 0.5, 0.3, '#fff4e6', 0, 0.05, 0, { sides: 16 });
        }),
    };
}
