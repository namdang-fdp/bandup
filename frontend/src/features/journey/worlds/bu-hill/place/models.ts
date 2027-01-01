/** People, things, a cat and a parrot, in the parts that move. */
import {
    CapsuleGeometry,
    ConeGeometry,
    SphereGeometry,
    TorusGeometry,
} from 'three';
import { buildBody, type Look } from '@/features/town/engine/body';
import type { Batch } from '@/features/town/engine/batch';
import { C } from '@/features/town/kit/draw';
import { ball, INK, make, WHITE } from '../../../street/engine/models';
import type { FolkId } from './folk';

const SKIN = '#f0bd95';
const LOOKS: Record<FolkId, Look> = {
    sau: {
        top: '#7f4fa3',
        collar: '#6a3f8c',
        legs: '#6a3f8c',
        shoes: C.wood,
        skin: '#eab58d',
        hair: '#cfc8d6',
        glasses: true,
    },
    minh: {
        top: '#7fa9dc',
        collar: '#f2f6ff',
        legs: '#7fa9dc',
        shoes: '#f2f6ff',
        skin: SKIN,
        hair: INK,
        short: true,
    },
    linh: {
        top: '#3f9a5f',
        collar: WHITE,
        legs: '#3f9a5f',
        shoes: WHITE,
        skin: SKIN,
        hair: '#3a2433',
        short: true,
    },
    binh: {
        top: '#9aa0ae',
        collar: '#7f8594',
        legs: '#4f5a78',
        shoes: C.wood,
        skin: '#dca57c',
        hair: '#4a3a45',
        short: true,
    },
};
/** On the head, around the neck of the body. */
const HEADS: Record<FolkId, (b: Batch) => void> = {
    sau: (b) => {
        // A string that holds the glasses
        for (const side of [-1, 1])
            b.tube(
                [
                    [side * 0.16, 0.19, 0.22],
                    [side * 0.27, 0.1, 0.06],
                    [side * 0.16, 0.0, -0.1],
                ],
                0.008,
                C.sun,
            );
        b.cyl(0.012, 0.012, 0.3, C.wood, 0, 0.47, -0.1, {
            rot: [0, 0, 1.3],
            sides: 6,
        });
    },
    minh: (b) => {
        for (const [x, y, z, tilt] of [
            [-0.18, 0.44, 0.02, 0.7],
            [-0.05, 0.5, 0.06, 0.2],
            [0.1, 0.5, 0.02, -0.3],
            [0.21, 0.41, -0.02, -0.8],
            [0.02, 0.48, -0.14, 0.1],
            [-0.14, 0.4, -0.18, 0.6],
        ])
            b.add(new ConeGeometry(0.08, 0.2, 6), INK, {
                pos: [x, y, z],
                rot: [0.1, 0, tilt],
            });
        // Tired eyes
        for (const side of [-1, 1])
            b.box(0.07, 0.012, 0.01, '#9a6f86', side * 0.09, 0.145, 0.238);
    },
    linh: (b) => {
        b.add(ball(0.075, 12), C.pink, { pos: [0, 0.43, -0.18] });
        b.add(new CapsuleGeometry(0.085, 0.3, 4, 10), '#3a2433', {
            pos: [0, 0.3, -0.33],
            rot: [0.5, 0, 0],
        });
        b.add(ball(0.09, 10), '#3a2433', { pos: [0, 0.12, -0.42] });
    },
    binh: (b) => {
        b.add(
            new SphereGeometry(
                0.295,
                20,
                10,
                0,
                Math.PI * 2,
                0,
                Math.PI * 0.45,
            ),
            '#f08a3c',
            { pos: [0, 0.24, -0.02] },
        );
        b.box(0.34, 0.03, 0.24, '#d9712a', 0, 0.3, 0.3, { rot: [0.15, 0, 0] });
        for (const side of [-1, 1]) {
            b.cyl(0.07, 0.07, 0.014, '#dfe6ee', side * 0.095, 0.185, 0.25, {
                rot: [Math.PI / 2, 0, 0],
            });
            b.add(new TorusGeometry(0.072, 0.011, 5, 16), INK, {
                pos: [side * 0.095, 0.19, 0.262],
            });
            b.add(ball(0.05, 10), '#4a3a45', {
                pos: [side * 0.045, 0.095, 0.24],
                scale: [1.2, 0.5, 0.5],
                rot: [0, 0, side * 0.25],
            });
        }
    },
};
/** On the body, which swings with it. */
const BODIES: Record<FolkId, (b: Batch) => void> = {
    sau: (b) => {
        for (const y of [0.5, 0.6, 0.7])
            b.add(ball(0.018, 8), C.sun, {
                pos: [0, y, 0.235 - (y - 0.4) * 0.15],
            });
    },
    minh: (b) => {
        for (const [x, lean] of [
            [-0.13, 0.05],
            [-0.045, 0.02],
            [0.045, -0.02],
            [0.13, -0.05],
        ])
            b.box(0.022, 0.38, 0.01, WHITE, x, 0.42, 0.2 - Math.abs(x) * 0.32, {
                rot: [-0.16, 0, lean],
            });
    },
    linh: (b) => {
        b.cyl(0.2, 0.208, 0.05, WHITE, 0, 0.55, 0, { sides: 16 });
        b.box(0.016, 0.38, 0.01, WHITE, 0, 0.42, 0.195, { rot: [-0.16, 0, 0] });
    },
    binh: (b) => {
        b.box(0.1, 0.1, 0.02, '#7f8594', -0.08, 0.62, 0.185, {
            rot: [-0.16, 0, 0],
        });
        b.cyl(0.01, 0.01, 0.1, C.blue, -0.07, 0.67, 0.19);
    },
};
export const buildFolk = (who: FolkId) => ({
    ...buildBody(LOOKS[who]),
    hat: make(HEADS[who]),
    shirt: make(BODIES[who]),
});

/* Things. Each stands on y = 0, and its front looks to +z. */
export type ThingId = 'guitar' | 'pot' | 'helmet' | 'clock' | 'lamp' | 'chair';
export const THINGS: Record<ThingId, (b: Batch) => void> = {
    guitar: (b) => {
        const wood = '#d98a4a';
        const id = b.add(ball(0.2, 18), wood, {
            pos: [0, 0.2, 0],
            scale: [1, 0.95, 0.36],
        });
        b.add(ball(0.15, 16), wood, {
            pos: [0, 0.44, 0],
            scale: [1, 0.95, 0.46],
            id,
        });
        b.cyl(0.065, 0.065, 0.02, INK, 0, 0.335, 0.066, {
            rot: [Math.PI / 2, 0, 0],
            sides: 18,
        });
        b.box(0.055, 0.52, 0.04, '#7a4632', 0, 0.5, 0.045);
        b.box(0.1, 0.15, 0.04, '#7a4632', 0, 1.0, 0.04);
        b.box(0.16, 0.025, 0.03, '#7a4632', 0, 0.16, 0.075);
        for (const x of [-0.016, 0, 0.016])
            b.box(0.004, 0.84, 0.004, C.cream, x, 0.18, 0.085);
        for (const side of [-1, 1])
            for (const y of [1.03, 1.1])
                b.add(ball(0.02, 8), C.cream, { pos: [side * 0.065, y, 0.04] });
    },
    pot: (b) => {
        b.cyl(0.24, 0.2, 0.26, '#d5d3dd', 0, 0, 0, { sides: 22 });
        b.cyl(0.26, 0.26, 0.03, C.steel, 0, 0.26, 0, { sides: 22 });
        b.cyl(0.06, 0.24, 0.07, '#c6c2d2', 0, 0.285, 0, { sides: 22 });
        b.add(ball(0.035, 10), C.red, { pos: [0, 0.38, 0] });
        for (const side of [-1, 1])
            b.add(new TorusGeometry(0.05, 0.014, 6, 12), C.red, {
                pos: [side * 0.26, 0.19, 0],
            });
    },
    helmet: (b) => {
        b.add(
            new SphereGeometry(0.2, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
            '#3f9a5f',
            { pos: [0, 0.02, 0], scale: [0.92, 0.85, 1.15] },
        );
        for (const x of [-0.07, 0, 0.07])
            b.box(0.025, 0.02, 0.28, WHITE, x, 0.175 - Math.abs(x) * 0.25, 0);
        b.tube(
            [
                [-0.17, 0.03, 0.02],
                [0, -0.08, 0.05],
                [0.17, 0.03, 0.02],
            ],
            0.01,
            INK,
        );
    },
    clock: (b) => {
        b.cyl(0.16, 0.16, 0.12, C.red, 0, 0.05, 0, {
            rot: [Math.PI / 2, 0, 0],
            sides: 24,
        });
        b.cyl(0.13, 0.13, 0.02, C.paper, 0, 0.1, 0.065, {
            rot: [Math.PI / 2, 0, 0],
            sides: 24,
        });
        b.box(0.014, 0.1, 0.01, INK, 0, 0.11, 0.08);
        b.box(0.014, 0.07, 0.01, INK, 0.01, 0.11, 0.08, { rot: [0, 0, -0.35] });
        for (const side of [-1, 1]) {
            b.add(
                new SphereGeometry(
                    0.065,
                    12,
                    6,
                    0,
                    Math.PI * 2,
                    0,
                    Math.PI * 0.5,
                ),
                C.sun,
                { pos: [side * 0.09, 0.25, 0], rot: [0, 0, side * -0.5] },
            );
            b.cyl(0.014, 0.014, 0.1, INK, side * 0.09, -0.01, 0, {
                rot: [0, 0, side * 0.5],
            });
        }
        b.box(0.03, 0.06, 0.03, INK, 0, 0.27, 0);
    },
    lamp: (b) => {
        b.cyl(0.13, 0.14, 0.04, C.teal, 0, 0, 0, { sides: 18 });
        b.tube(
            [
                [0, 0.03, 0],
                [-0.1, 0.26, 0],
                [0.02, 0.46, 0],
            ],
            0.018,
            C.teal,
        );
        b.add(new ConeGeometry(0.15, 0.17, 16), C.sun, {
            pos: [0.07, 0.45, 0.02],
            rot: [0, 0, 0.5],
        });
    },
    chair: (b) => {
        b.box(0.5, 0.07, 0.48, C.pink, 0, 0.4, 0);
        for (const x of [-0.2, 0.2]) {
            b.box(0.05, 0.4, 0.05, C.wood, x, 0, 0.19);
            b.box(0.05, 0.92, 0.05, C.wood, x, 0, -0.2);
        }
        b.box(0.44, 0.14, 0.04, C.pink, 0, 0.76, -0.2);
        b.box(0.44, 0.06, 0.03, C.wood, 0, 0.6, -0.2);
        // A heart, because it is Bu's
        b.add(ball(0.045, 10), WHITE, {
            pos: [-0.025, 0.84, -0.175],
            scale: [1, 1, 0.3],
        });
        b.add(ball(0.045, 10), WHITE, {
            pos: [0.025, 0.84, -0.175],
            scale: [1, 1, 0.3],
        });
    },
};
/** Over something that must not get wet. */
export const buildCover = () =>
    make((b) => {
        b.add(ball(0.34, 14), C.blue, {
            pos: [0, 0.25, 0],
            scale: [1, 0.95, 0.85],
        });
        b.cyl(0.33, 0.42, 0.24, C.blue, 0, 0, 0, { sides: 14 });
        b.cyl(0.4, 0.41, 0.03, C.cream, 0, 0.1, 0, { sides: 14 });
    });

export const TANK = { w: 0.8, h: 0.46, d: 0.44 };
export const buildTank = () => ({
    frame: make((b) => {
        const { w, h, d } = TANK;
        for (const y of [0, h]) {
            for (const z of [-1, 1])
                b.box(w + 0.03, 0.03, 0.03, INK, 0, y, (z * d) / 2);
            for (const x of [-1, 1])
                b.box(0.03, 0.03, d + 0.03, INK, (x * w) / 2, y, 0);
        }
        for (const x of [-1, 1])
            for (const z of [-1, 1])
                b.box(0.028, h, 0.028, INK, (x * w) / 2, 0, (z * d) / 2);
        b.box(w, 0.06, d, '#e8c98a', 0, 0.01, 0);
        b.cyl(0.02, 0.035, 0.24, C.leaf, -0.26, 0.05, -0.1, {
            rot: [0, 0, 0.15],
        });
        b.cyl(0.02, 0.035, 0.18, C.leafDark, -0.2, 0.05, -0.06, {
            rot: [0, 0, -0.2],
        });
        b.add(ball(0.07, 10), '#b9a9bd', { pos: [0.25, 0.08, -0.05] });
    }),
    water: make((b) =>
        b.box(TANK.w - 0.02, 1, TANK.d - 0.02, '#8fd3ee', 0, 0, 0),
    ),
    fish: [C.red, '#f08a3c', C.sun].map((color) =>
        make((b) => {
            b.add(ball(0.05, 12), color, { scale: [1.5, 1, 0.6] });
            b.add(new ConeGeometry(0.045, 0.07, 4), color, {
                pos: [-0.1, 0, 0],
                rot: [0, 0, -Math.PI / 2],
                scale: [1, 1, 0.4],
            });
            b.add(ball(0.011, 6), INK, { pos: [0.05, 0.012, 0.027] });
        }),
    ),
});

const FUR = '#3a3040';
const cat = (b: Batch, sits: boolean) => {
    if (sits) {
        const id = b.add(ball(0.15, 16), FUR, {
            pos: [0, 0.14, -0.03],
            scale: [1, 1, 1.05],
        });
        b.add(ball(0.11, 14), FUR, {
            pos: [0, 0.27, 0.01],
            scale: [0.95, 1.2, 0.9],
            id,
        });
        for (const side of [-1, 1])
            b.add(new CapsuleGeometry(0.032, 0.16, 4, 8), FUR, {
                pos: [side * 0.055, 0.11, 0.1],
                id,
            });
        b.add(ball(0.045, 10), '#f4eef8', {
            pos: [0, 0.27, 0.085],
            scale: [1, 1.2, 0.5],
        });
    } else {
        b.add(new CapsuleGeometry(0.11, 0.24, 6, 14), FUR, {
            pos: [0, 0.25, 0],
            rot: [Math.PI / 2, 0, 0],
        });
    }
};
/** Muc, all black with yellow eyes. Around the neck for the head, around the hips for the legs. */
export const buildCat = () => ({
    sits: make((b) => cat(b, true)),
    walks: make((b) => cat(b, false)),
    leg: make((b) =>
        b.add(new CapsuleGeometry(0.032, 0.12, 4, 8), FUR, {
            pos: [0, -0.08, 0],
        }),
    ),
    tail: make((b) =>
        b.tube(
            [
                [0, 0, 0],
                [0, 0.1, -0.12],
                [0, 0.26, -0.13],
                [0, 0.34, -0.06],
            ],
            0.028,
            FUR,
        ),
    ),
    head: make((b) => {
        const id = b.add(ball(0.13, 18), FUR, { scale: [1.1, 0.95, 1] });
        for (const side of [-1, 1]) {
            b.add(new ConeGeometry(0.05, 0.11, 5), FUR, {
                pos: [side * 0.085, 0.12, 0],
                rot: [0, 0, side * -0.2],
                id,
            });
            b.add(ball(0.03, 10), C.sun, {
                pos: [side * 0.055, 0.02, 0.112],
                scale: [1, 1.1, 0.4],
            });
            b.add(ball(0.014, 8), INK, {
                pos: [side * 0.055, 0.02, 0.124],
                scale: [0.7, 1.5, 0.4],
            });
            for (const y of [-0.03, -0.045])
                b.box(0.1, 0.005, 0.005, '#c9bdd6', side * 0.11, y, 0.1, {
                    rot: [0, 0, side * (y + 0.04) * 8],
                });
        }
        b.add(ball(0.014, 8), C.pink, { pos: [0, -0.015, 0.132] });
    }),
    tongue: make((b) =>
        b.add(ball(0.022, 8), C.red, {
            pos: [0, -0.06, 0.125],
            scale: [1, 1.2, 0.5],
        }),
    ),
});
