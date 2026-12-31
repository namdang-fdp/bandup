/** Bu and Nam, in the parts that move. Both look towards +z. */
import {
    CapsuleGeometry,
    ExtrudeGeometry,
    Shape,
    SphereGeometry,
    TorusGeometry,
} from 'three';
import { Batch, createRandom, newId } from '@/features/town/engine/batch';

export const make = (build: (batch: Batch) => void, seed = 1) => {
    const batch = new Batch(createRandom(seed), { bend: false });
    build(batch);
    return batch.build();
};
const ball = (r: number, fine = 16) =>
    new SphereGeometry(r, fine, Math.round(fine * 0.7));

const INK = '#351d2d';
const WHITE = '#fffaf7';
const PINK = '#ba4374';
const BLUSH = '#f2a3c0';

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

const TEAL = '#1d9a90';
const DARK = '#544c5c';
const SKIN = '#f3c19d';
const HAIR = '#2b1c26';
const BAG = '#ffd21f';

export const NAM = { hip: 0.56, neck: 1.02, arm: 0.95 };

type Mood = 'calm' | 'cross' | 'nervous';

export function buildNam() {
    /** Brows, eyes and a mouth: what changes when he is asked too much. */
    const face = (mood: Mood) =>
        make((b) => {
            for (const side of [-1, 1]) {
                const x = side * 0.1;
                const tilt = { calm: 0.08, cross: -0.55, nervous: 0.55 }[mood];
                b.box(
                    0.095,
                    0.026,
                    0.02,
                    HAIR,
                    x,
                    mood === 'cross' ? 0.252 : 0.278,
                    0.228,
                    {
                        rot: [0, side * 0.35, side * -tilt],
                    },
                );
                if (mood === 'nervous')
                    b.add(ball(0.047, 12), WHITE, {
                        pos: [x, 0.205, 0.212],
                        scale: [1, 1.15, 0.45],
                    });
                b.add(ball(mood === 'nervous' ? 0.021 : 0.03, 10), INK, {
                    pos: [
                        x + (mood === 'nervous' ? 0.014 : 0),
                        0.205,
                        mood === 'nervous' ? 0.233 : 0.226,
                    ],
                    scale: [0.85, mood === 'cross' ? 0.8 : 1.3, 0.5],
                });
            }
            if (mood === 'calm')
                b.add(new TorusGeometry(0.045, 0.012, 5, 12, Math.PI), INK, {
                    pos: [0, 0.112, 0.225],
                    rot: [0.2, 0, Math.PI],
                });
            if (mood === 'cross')
                b.box(0.075, 0.018, 0.02, INK, 0, 0.082, 0.224, {
                    rot: [0, 0, 0.12],
                });
            if (mood === 'nervous') {
                b.add(ball(0.03, 10), INK, {
                    pos: [0, 0.085, 0.222],
                    scale: [1.6, 0.7, 0.4],
                });
                // Sweat
                b.add(ball(0.03, 8), '#9fdcf5', {
                    pos: [0.215, 0.27, 0.14],
                    scale: [0.8, 1.4, 0.8],
                });
                b.add(ball(0.022, 8), '#9fdcf5', {
                    pos: [-0.235, 0.18, 0.1],
                    scale: [0.8, 1.4, 0.8],
                });
            }
        });
    return {
        torso: make((b) => {
            b.cyl(0.18, 0.225, 0.4, TEAL, 0, 0.58, 0, { sides: 16 });
            b.cyl(0.232, 0.236, 0.05, '#146f69', 0, 0.55, 0, { sides: 16 });
            b.cyl(0.203, 0.21, 0.055, WHITE, 0, 0.76, 0, { sides: 16 });
            b.add(new TorusGeometry(0.13, 0.055, 7, 14), '#26ada2', {
                pos: [0, 0.985, -0.02],
                rot: [Math.PI / 2 - 0.15, 0, 0],
            });
            b.box(0.018, 0.34, 0.02, WHITE, 0, 0.6, 0.212, {
                rot: [-0.11, 0, 0],
            });
            for (const side of [-1, 1])
                b.box(0.05, 0.38, 0.05, '#6b3b78', side * 0.12, 0.6, 0.175, {
                    rot: [-0.13, 0, side * 0.05],
                });
        }),
        bag: make((b) => {
            b.box(0.36, 0.44, 0.2, BAG, 0, -0.2, 0);
            b.box(0.38, 0.13, 0.23, '#f5b400', 0, 0.15, 0);
            b.box(0.24, 0.17, 0.07, '#ffc400', 0, -0.17, -0.12);
            for (const side of [-1, 1])
                b.box(0.04, 0.3, 0.02, '#6b3b78', side * 0.12, -0.08, -0.115);
        }),
        ribbon: make((b) => {
            b.box(0.05, 0.24, 0.015, '#ff4f93', 0.2, -0.02, 0.02, {
                rot: [0, 0, 0.5],
            });
            b.box(0.05, 0.2, 0.015, '#ff4f93', 0.27, -0.14, 0.03, {
                rot: [0, 0, -0.35],
            });
        }),
        head: make((b) => {
            const skin = newId();
            b.add(ball(0.235, 20), SKIN, { pos: [0, 0.2, 0], id: skin });
            b.add(ball(0.03, 8), '#eab08a', {
                pos: [0, 0.15, 0.234],
                id: skin,
            });
            for (const side of [-1, 1]) {
                b.add(ball(0.045, 10), SKIN, {
                    pos: [side * 0.232, 0.17, 0],
                    id: skin,
                });
                b.add(ball(0.04, 10), BLUSH, {
                    pos: [side * 0.15, 0.125, 0.172],
                    scale: [1, 0.6, 0.4],
                    id: skin,
                });
                b.box(0.02, 0.2, 0.03, '#7a4f35', side * 0.225, -0.02, 0.05);
            }
            // Hair under the helmet
            const hair = newId();
            for (const [x, y, z, r] of [
                [-0.19, 0.29, 0.1, 0.075],
                [-0.09, 0.33, 0.185, 0.07],
                [0.03, 0.335, 0.2, 0.075],
                [0.14, 0.32, 0.16, 0.08],
                [0.22, 0.26, 0.06, 0.07],
                [0.2, 0.16, -0.1, 0.09],
                [-0.2, 0.16, -0.1, 0.09],
                [0, 0.13, -0.2, 0.13],
            ])
                b.blob(r, HAIR, x, y, z, { facets: 1, id: hair });
            // A cream helmet with green stripes, and goggles pushed up
            const dome = (
                from: number,
                size: number,
                color: string,
                r: number,
            ) =>
                b.add(
                    new SphereGeometry(r, 8, 9, from, size, 0, Math.PI * 0.5),
                    color,
                    { pos: [0, 0.265, -0.025], rot: [-0.22, 0, 0] },
                );
            for (let i = 0; i < 8; i++)
                dome(
                    (i * Math.PI) / 4 + Math.PI / 8,
                    Math.PI / 4,
                    i % 2 ? '#fff4e6' : TEAL,
                    0.275,
                );
            b.add(new TorusGeometry(0.272, 0.018, 6, 24), '#7a4f35', {
                pos: [0, 0.27, -0.025],
                rot: [Math.PI / 2 - 0.22, 0, 0],
            });
            for (const side of [-1, 1]) {
                b.add(new TorusGeometry(0.062, 0.02, 6, 14), '#7a4f35', {
                    pos: [side * 0.08, 0.42, 0.205],
                    rot: [-0.55, side * 0.25, 0],
                });
                b.cyl(0.055, 0.055, 0.02, '#a88be0', side * 0.08, 0.41, 0.205, {
                    rot: [Math.PI / 2 - 0.55, 0, side * -0.25],
                });
            }
        }),
        faces: {
            calm: face('calm'),
            cross: face('cross'),
            nervous: face('nervous'),
        },
        arm: make((b) => {
            b.add(new CapsuleGeometry(0.07, 0.2, 4, 10), TEAL, {
                pos: [0, -0.14, 0],
            });
            b.cyl(0.074, 0.074, 0.04, '#146f69', 0, -0.29, 0, { sides: 10 });
            b.add(ball(0.055, 10), SKIN, { pos: [0, -0.32, 0] });
        }),
        leg: make((b) => {
            b.add(new CapsuleGeometry(0.095, 0.28, 4, 10), DARK, {
                pos: [0, -0.2, 0],
            });
            b.box(0.05, 0.13, 0.14, '#433b4b', 0.085, -0.3, 0);
            b.cyl(0.08, 0.08, 0.05, '#2f2936', 0, -0.44, 0, { sides: 10 });
            b.add(ball(0.1, 12), '#f4ead8', {
                pos: [0, -0.49, 0.045],
                scale: [0.85, 0.65, 1.5],
            });
            b.box(0.15, 0.04, 0.27, TEAL, 0, -0.56, 0.045);
        }),
        parcel: make((b) => {
            b.box(0.34, 0.26, 0.28, '#d9a066', 0, 0, 0);
            b.box(0.06, 0.265, 0.285, '#f6d98f', 0, 0, 0);
            b.box(0.11, 0.08, 0.004, WHITE, 0.1, 0.14, 0.142);
            for (const y of [0.16, 0.18, 0.2])
                b.box(0.08, 0.007, 0.004, INK, 0.1, y, 0.145);
        }),
        /** What he is afraid of losing. */
        puff: make((b) => {
            b.add(ball(0.07, 8), WHITE, { pos: [0, 0, 0] });
        }),
    };
}

/** What Bu holds up to have a look at. */
export const buildItems = () => ({
    clock: make((b) => {
        b.cyl(0.15, 0.15, 0.05, INK, 0, -0.025, 0, {
            rot: [Math.PI / 2, 0, 0],
            sides: 18,
        });
        b.cyl(0.125, 0.125, 0.05, WHITE, 0, -0.025, 0.012, {
            rot: [Math.PI / 2, 0, 0],
            sides: 18,
        });
    }),
    bell: make((b) => {
        b.add(
            new SphereGeometry(0.12, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2),
            '#fbd452',
            {
                pos: [0, -0.03, 0],
            },
        );
        b.cyl(0.128, 0.128, 0.018, '#d99a1f', 0, -0.034, 0, { sides: 24 });
        b.cyl(0.15, 0.16, 0.04, '#7a4f35', 0, -0.075, 0, { sides: 24 });
        b.cyl(0.018, 0.018, 0.04, INK, 0, 0.08, 0);
        b.add(ball(0.032, 12), PINK, { pos: [0, 0.125, 0] });
        // Where the lamp shines on it
        b.add(ball(0.03, 10), '#fff6cf', {
            pos: [-0.052, 0.045, 0.078],
            scale: [0.8, 1.2, 0.4],
        });
    }),
    map: make((b) => {
        b.box(0.36, 0.26, 0.015, '#cfe3c8', 0, -0.13, 0);
        for (const [x, y] of [
            [-0.1, 0.04],
            [0.08, -0.06],
            [0.12, 0.07],
        ])
            b.add(ball(0.022, 8), '#d9534f', { pos: [x, y, 0.02] });
    }),
    phone: make((b) => {
        b.box(0.17, 0.3, 0.025, INK, 0, -0.15, 0);
        b.box(0.05, 0.008, 0.027, '#8f7f95', 0, 0.134, 0.002);
    }),
    tape: make((b) => {
        b.add(new TorusGeometry(0.1, 0.042, 4, 32), '#f0c564', {
            scale: [1, 1, 1.5],
        });
        b.add(new TorusGeometry(0.066, 0.011, 6, 28), '#a8744a', {
            scale: [1, 1, 4.6],
        });
        // The end that came loose
        b.box(0.1, 0.075, 0.006, '#f6d98f', 0.12, 0.085, 0, {
            rot: [Math.PI / 2, 0, 0.5],
        });
    }),
    ribbon: make((b) => {
        // A bow with two ends
        for (const side of [-1, 1]) {
            b.add(new TorusGeometry(0.06, 0.02, 6, 18), '#ff4f93', {
                pos: [side * 0.08, 0.05, 0],
                rot: [0, 0, side * 0.35],
                scale: [1.25, 0.75, 1.3],
            });
            b.box(0.045, 0.2, 0.012, '#ff4f93', side * 0.045, -0.18, 0, {
                rot: [0, 0, side * 0.32],
            });
        }
        b.add(ball(0.034, 12), '#d92f74', { pos: [0, 0.04, 0.012] });
    }),
});
