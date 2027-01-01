/** The Fox after his portraits, and the things on the stage. Everything looks towards +z. */
import {
    CapsuleGeometry,
    CircleGeometry,
    ConeGeometry,
    ExtrudeGeometry,
    OctahedronGeometry,
    Shape,
    SphereGeometry,
    TorusGeometry,
} from 'three';
import type { Batch } from '@/features/town/engine/batch';
import { C } from '@/features/town/kit/draw';
import { ball, INK, make, WHITE } from '../../engine/models';
import { COLORS } from '../data/theatre';
import type { FoxPose } from './duel';

const FUR = '#ea7f2d';
const CREAM = '#ffe9c9';
const COAT = '#a34a78';
const COAT_DARK = '#77305a';
const LINING = '#2a9a82';
const SCARF = '#d8436c';
const TROUSERS = '#b06a9a';
const SHOE = '#8a4a34';
const { GOLD, WINE, WINE_DARK } = COLORS;

/** Heights of the joints. */
export const FOX = { hip: 0.5, neck: 1.06, arm: 0.98, tail: 0.5 };

function face(b: Batch, pose: FoxPose) {
    const scared = pose === 'lose';
    const laughs = pose === 'laugh' || pose === 'bow';
    for (const side of [-1, 1]) {
        const x = side * 0.115;
        if (laughs)
            // Shut tight
            b.add(new TorusGeometry(0.045, 0.014, 5, 12, Math.PI), INK, {
                pos: [x, 0.27, 0.262],
                rot: [-0.1, side * 0.3, 0],
            });
        else {
            b.add(ball(0.062, 14), scared ? WHITE : '#ffd23e', {
                pos: [x, 0.285, 0.235],
                scale: [0.9, scared ? 1.35 : 0.95, 0.5],
            });
            b.add(ball(scared ? 0.022 : 0.032, 10), INK, {
                pos: [x + (scared ? 0 : 0.012), 0.285, 0.262],
                scale: [0.8, 1.2, 0.5],
            });
            // Half shut, and very pleased with himself
            if (!scared)
                b.box(0.14, 0.045, 0.05, FUR, x, 0.31, 0.25, {
                    rot: [0.2, side * 0.3, side * 0.12],
                });
        }
        b.box(0.12, 0.028, 0.03, INK, x, scared ? 0.41 : 0.375, 0.235, {
            rot: [0, side * 0.35, side * (scared ? 0.45 : -0.28)],
        });
    }
    if (laughs || scared) {
        b.add(ball(0.08, 14), '#7a1f3c', {
            pos: [0, 0.075, 0.3],
            scale: [laughs ? 1 : 0.75, laughs ? 0.75 : 1, 0.7],
        });
        if (laughs)
            b.add(ball(0.045, 10), '#f27a92', {
                pos: [0, 0.045, 0.34],
                scale: [1, 0.5, 0.6],
            });
    } else
        b.add(new TorusGeometry(0.07, 0.012, 5, 14, Math.PI * 0.8), INK, {
            pos: [0.02, 0.125, 0.36],
            rot: [0.25, 0, Math.PI * 1.12],
        });
}

export const buildFox = () => ({
    torso: make((b) => {
        // A long coat, open over a waistcoat
        b.cyl(0.19, 0.38, 0.78, COAT, 0, 0.27, -0.02, { sides: 18 });
        b.cyl(0.3, 0.37, 0.05, COAT_DARK, 0, 0.27, -0.02, { sides: 18 });
        b.box(0.2, 0.62, 0.1, '#f6d98f', 0, 0.44, 0.215, {
            rot: [-0.16, 0, 0],
        });
        for (const y of [0.56, 0.7, 0.84])
            b.add(ball(0.019, 8), GOLD, {
                pos: [0, y, 0.3 - (y - 0.5) * 0.17],
            });
        for (const side of [-1, 1]) {
            b.box(0.07, 0.74, 0.06, LINING, side * 0.13, 0.33, 0.245, {
                rot: [-0.17, side * 0.35, side * 0.07],
            });
            // Pockets for everything a trickster needs
            for (const [y, r] of [
                [0.38, 0.335],
                [0.62, 0.275],
            ]) {
                b.box(0.16, 0.15, 0.07, COAT, side * r * 0.82, y, r * 0.62, {
                    rot: [-0.18, side * 0.9, 0],
                });
                b.box(
                    0.17,
                    0.05,
                    0.08,
                    COAT_DARK,
                    side * r * 0.83,
                    y + 0.12,
                    r * 0.63,
                    {
                        rot: [-0.18, side * 0.9, 0],
                    },
                );
            }
        }
        // The watch on its chain
        b.add(new TorusGeometry(0.05, 0.016, 6, 16), GOLD, {
            pos: [-0.16, 0.42, 0.34],
        });
        b.add(new CircleGeometry(0.045, 16), WHITE, {
            pos: [-0.16, 0.42, 0.342],
        });
        // The collar stands up, and the scarf goes round twice
        for (const side of [-1, 1])
            b.box(0.16, 0.16, 0.05, LINING, side * 0.17, 0.97, 0.02, {
                rot: [0, side * 1, side * -0.5],
            });
        b.add(new TorusGeometry(0.155, 0.062, 8, 18), SCARF, {
            pos: [0, 1.0, 0.01],
            rot: [Math.PI / 2 - 0.15, 0, 0],
        });
        b.box(0.12, 0.42, 0.05, SCARF, 0.09, 0.56, 0.26, {
            rot: [-0.14, 0, 0.1],
        });
        for (const x of [0.065, 0.1, 0.135])
            b.box(0.022, 0.06, 0.05, '#a82c50', x + 0.02, 0.5, 0.295);
    }),
    head: make((b) => {
        const fur = b.add(ball(0.27, 22), FUR, {
            pos: [0, 0.24, 0],
            scale: [1.06, 0.94, 0.95],
        });
        for (const side of [-1, 1]) {
            // Cheeks that end in a point
            b.add(new ConeGeometry(0.15, 0.3, 10), CREAM, {
                pos: [side * 0.2, 0.13, 0.1],
                rot: [0.3, 0, side * -2.05],
                scale: [1, 1, 0.75],
            });
            b.add(new ConeGeometry(0.125, 0.33, 10), FUR, {
                pos: [side * 0.2, 0.53, -0.02],
                rot: [-0.1, 0, side * -0.28],
                scale: [1, 1, 0.55],
                id: fur,
            });
            b.add(new ConeGeometry(0.07, 0.21, 8), CREAM, {
                pos: [side * 0.196, 0.5, 0.045],
                rot: [-0.1, 0, side * -0.28],
                scale: [1, 1, 0.35],
            });
        }
        // The long nose
        const nose = b.add(new ConeGeometry(0.15, 0.36, 14), FUR, {
            pos: [0, 0.19, 0.33],
            rot: [Math.PI / 2 + 0.06, 0, 0],
            scale: [0.95, 1, 0.66],
        });
        b.add(new ConeGeometry(0.14, 0.32, 14), CREAM, {
            pos: [0, 0.145, 0.3],
            rot: [Math.PI / 2 + 0.1, 0, 0],
            scale: [0.95, 1, 0.6],
            id: nose,
        });
        b.add(ball(0.052, 12), INK, {
            pos: [0, 0.205, 0.51],
            scale: [1.1, 0.85, 0.9],
        });
        // A hat that has seen better days
        b.cyl(0.235, 0.235, 0.035, COAT_DARK, 0.03, 0.47, -0.03, {
            sides: 20,
            rot: [0, 0, -0.16],
        });
        b.cyl(0.19, 0.15, 0.32, COAT, 0.055, 0.5, -0.03, {
            sides: 18,
            rot: [0, 0, -0.16],
        });
        b.cyl(0.158, 0.155, 0.075, LINING, 0.04, 0.5, -0.03, {
            sides: 18,
            rot: [0, 0, -0.16],
        });
    }),
    faces: Object.fromEntries(
        (['smirk', 'laugh', 'lose', 'bow', 'pant'] as const).map((pose) => [
            pose,
            make((b) => face(b, pose === 'pant' ? 'lose' : pose)),
        ]),
    ) as Record<FoxPose, ReturnType<typeof make>>,
    arm: make((b) => {
        b.add(new CapsuleGeometry(0.075, 0.24, 5, 12), COAT, {
            pos: [0, -0.15, 0],
        });
        b.cyl(0.1, 0.105, 0.1, COAT_DARK, 0, -0.34, 0, { sides: 14 });
        b.add(ball(0.07, 12), CREAM, { pos: [0, -0.39, 0.01] });
    }),
    leg: make((b) => {
        b.add(new CapsuleGeometry(0.09, 0.2, 4, 10), TROUSERS, {
            pos: [0, -0.17, 0],
        });
        b.cyl(0.05, 0.05, 0.12, CREAM, 0, -0.44, 0);
        b.box(0.15, 0.1, 0.27, SHOE, 0, -0.5, 0.05);
        b.box(0.08, 0.05, 0.03, GOLD, 0, -0.44, 0.18);
    }),
    /** As long as the one you saw on the street, and now in colour. */
    tail: [0.1, 0.13, 0.155, 0.15, 0.1].map((r, i) =>
        make((b) =>
            b.add(ball(r, 14), i > 2 ? CREAM : FUR, {
                pos: [0, 0, -0.14],
                scale: [1, 1, 1.5],
            }),
        ),
    ),
    card: make((b) => {
        b.box(0.15, 0.22, 0.012, '#fff4e6', 0, 0, 0);
        b.box(0.115, 0.18, 0.016, '#b8305a', 0, 0.02, 0);
        b.add(new OctahedronGeometry(0.035), GOLD, {
            pos: [0, 0.11, 0.008],
            scale: [0.8, 1.2, 0.3],
        });
    }),
});

/** Bu's present, with its lid in two halves. */
export const buildBox = () => ({
    box: make((b) => {
        b.box(0.56, 0.44, 0.5, '#d9a066', 0, 0, 0);
        b.box(0.5, 0.01, 0.44, '#8a5a3c', 0, 0.436, 0);
        b.box(0.09, 0.445, 0.51, '#f6d98f', 0, 0, 0);
        b.box(0.18, 0.12, 0.01, '#fffaf7', -0.15, 0.2, 0.255);
    }),
    flap: make((b) => {
        b.box(0.27, 0.025, 0.5, '#e3b078', 0.135, 0, 0);
    }),
});
/** Bu's new hat: the one from the map. Around the middle of the head. */
export const buildHat = () =>
    make((b) => {
        b.cyl(0.4, 0.42, 0.045, '#a8672f', 0, 0.44, 0, { sides: 28 });
        b.cyl(0.275, 0.29, 0.07, '#7a3f22', 0, 0.475, 0, { sides: 24 });
        b.add(
            new SphereGeometry(0.28, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2),
            '#c98a45',
            { pos: [0, 0.53, 0], scale: [1, 0.95, 1] },
        );
        b.add(ball(0.05, 10), '#e8468a', { pos: [0, 0.81, 0] });
    });
export const buildTin = () =>
    make((b) => {
        b.box(0.36, 0.14, 0.26, '#8c9bb8', 0, 0, 0);
        b.box(0.38, 0.04, 0.28, '#6d7c9c', 0, 0.13, 0);
    });

const star = (r: number) => {
    const shape = new Shape();
    for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        const far = i % 2 ? r * 0.45 : r;
        shape.lineTo(Math.sin(a) * far, Math.cos(a) * far);
    }
    return new ExtrudeGeometry(shape, { depth: 0.03, bevelEnabled: false });
};

export const buildStage = () => ({
    sign: make((b) => {
        b.box(2.86, 1.34, 0.07, '#8a5a3c', 0, -0.67, 0);
        b.box(2.7, 1.18, 0.09, '#fff4e6', 0, -0.59, 0);
        for (const side of [-1, 1])
            b.cyl(0.025, 0.025, 5, '#d9b98a', side * 1.2, 0.6, 0, { sides: 6 });
    }),
    /** With a ring to pull at its end. */
    rope: make((b) => {
        b.cyl(0.022, 0.022, 1.35, '#d9b98a', 0, 0.1, 0, { sides: 6 });
        b.add(new TorusGeometry(0.09, 0.028, 7, 16), C.red, { pos: [0, 0, 0] });
    }),
    lamp: make((b) => {
        b.box(0.5, 0.1, 0.42, C.ink, 0, 0.1, 0);
        for (const x of [-0.2, 0.2])
            for (const z of [-0.15, 0.15])
                b.cyl(0.07, 0.07, 0.05, C.steel, x, 0.03, z, {
                    rot: [0, 0, Math.PI / 2],
                });
        b.cyl(0.035, 0.035, 0.75, C.steel, 0, 0.2, 0);
        b.cyl(0.24, 0.16, 0.4, '#4a3a5e', 0, 0.85, -0.05, {
            rot: [-Math.PI / 2 + 0.25, 0, 0],
            sides: 18,
        });
        b.cyl(0.2, 0.2, 0.03, '#fff1b8', 0, 1.06, -0.25, {
            rot: [-Math.PI / 2 + 0.25, 0, 0],
            sides: 18,
        });
    }),
    stand: make((b) => {
        b.cyl(0.2, 0.3, 0.7, WINE, 0, 0, 0, { sides: 14 });
        b.cyl(0.32, 0.32, 0.07, GOLD, 0, 0.7, 0, { sides: 18 });
    }),
    bag: make((b) => {
        b.add(ball(0.34, 16), '#cfa877', {
            pos: [0, 0.3, 0],
            scale: [1, 0.9, 1],
        });
        b.cyl(0.08, 0.15, 0.18, '#b98f5e', 0, 0.55, 0);
        b.cyl(0.095, 0.095, 0.05, C.red, 0, 0.58, 0);
    }),
    cloud: make((b) => {
        for (const [x, r] of [
            [-0.42, 0.3],
            [0, 0.44],
            [0.44, 0.32],
        ])
            b.cyl(r, r, 0.12, C.paper, x, 0.3, 0, {
                rot: [Math.PI / 2, 0, 0],
                sides: 20,
            });
    }),
    moon: make((b) => {
        b.cyl(0.85, 0.85, 0.16, C.sun, 0, 0.7, 0, {
            rot: [Math.PI / 2, 0, 0],
            sides: 30,
        });
        for (const [x, y, r] of [
            [0.3, 1, 0.14],
            [-0.3, 0.6, 0.2],
            [0.2, 0.4, 0.1],
        ])
            b.cyl(r, r, 0.18, '#d99a1f', x, y, 0, {
                rot: [Math.PI / 2, 0, 0],
                sides: 16,
            });
    }),
    star: make((b) => {
        b.add(star(0.1), C.sun, {});
    }),
    /** Half of the curtain, hung at x 0 and as wide as it gets. */
    curtain: make((b) => {
        for (let i = 0; i < 20; i++)
            b.cyl(
                0.26,
                0.3,
                5.9,
                i % 2 ? WINE_DARK : WINE,
                0.2 + i * 0.41,
                0,
                0,
                {
                    sides: 9,
                },
            );
        b.box(8.2, 0.3, 0.5, GOLD, 4.1, 0.04, 0.12);
        b.box(8.2, 0.16, 0.66, GOLD, 4.1, 5.85, 0);
    }),
    /** A puppet: his head on a spring, out of a box. */
    spring: make((b) => {
        b.box(0.62, 0.5, 0.62, C.teal, 0, 0, 0);
        b.box(0.66, 0.08, 0.66, GOLD, 0, 0.46, 0);
    }),
    coil: make((b) => {
        for (let i = 0; i < 6; i++)
            b.add(new TorusGeometry(0.13, 0.025, 6, 16), C.steel, {
                pos: [0, i * 0.12, 0],
                rot: [Math.PI / 2 + 0.15, 0, 0],
            });
    }),
});

/** Cake, balloons and everything else that was under the sheet. */
export const buildParty = () => ({
    table: make((b) => {
        b.box(3.4, 0.72, 0.9, WINE, 0, 0, 0);
        b.box(3.5, 0.08, 1, '#fff4e6', 0, 0.72, 0);
        for (let i = 0; i < 7; i++)
            b.add(ball(0.24, 12), '#fff4e6', {
                pos: [i * 0.5 - 1.5, 0.72, 0.44],
                scale: [1, 0.6, 0.3],
            });
        // Three floors of cake
        for (const [r, y, h, color] of [
            [0.52, 0.8, 0.28, '#ffd3e0'],
            [0.37, 1.08, 0.24, '#fff4e6'],
            [0.22, 1.32, 0.2, '#ffd3e0'],
        ] as const) {
            b.cyl(r, r, h, color, 0, y, 0, { sides: 26 });
            for (let i = 0; i < r * 22; i++) {
                const a = (i / Math.floor(r * 22 + 0.99)) * Math.PI * 2;
                b.add(ball(0.045, 8), i % 2 ? '#e0355f' : WHITE, {
                    pos: [Math.sin(a) * r, y + h, Math.cos(a) * r],
                });
            }
        }
        // Presents and noodles
        for (const [x, w, h, color, tie] of [
            [-1.4, 0.4, 0.34, C.teal, C.sun],
            [-0.95, 0.3, 0.26, C.sun, C.pink],
            [1.45, 0.42, 0.3, '#9a63a8', C.sun],
        ] as const) {
            b.box(w, h, w, color, x, 0.8, 0);
            b.box(0.06, h + 0.01, w + 0.01, tie, x, 0.8, 0);
            b.box(w + 0.01, h + 0.01, 0.06, tie, x, 0.8, 0);
        }
        b.cyl(0.24, 0.15, 0.18, C.paper, 0.95, 0.8, 0.05, { sides: 18 });
        b.cyl(0.2, 0.2, 0.03, '#f0b93f', 0.95, 0.96, 0.05, { sides: 18 });
    }),
    candle: make((b) => {
        b.cyl(0.018, 0.018, 0.16, C.sun, 0, 0, 0, { sides: 8 });
    }),
    flame: make((b) => {
        b.add(new ConeGeometry(0.03, 0.1, 8), '#fff1a0', { pos: [0, 0.05, 0] });
    }),
    balloon: (
        ['#e8468a', '#ffd23e', '#3fa7b5', '#8ee0a8', '#9a63d8'] as const
    ).map((color) =>
        make((b) => {
            b.add(ball(0.26, 16), color, {
                pos: [0, 0, 0],
                scale: [1, 1.18, 1],
            });
            b.add(new ConeGeometry(0.05, 0.08, 8), color, {
                pos: [0, -0.33, 0],
            });
            b.cyl(0.008, 0.008, 1.5, WHITE, 0, -1.86, 0, { sides: 4 });
        }),
    ),
    /** Everything in the dark: you can only guess. */
    secret: make((b) => {
        const dark = '#6b5f9a';
        b.box(1.9, 0.75, 0.7, dark, 0, 0, 0);
        b.cyl(0.34, 0.36, 0.5, '#7d70ae', -0.3, 0.75, 0, { sides: 18 });
        for (const x of [-0.45, -0.3, -0.15])
            b.cyl(0.02, 0.02, 0.2, C.sun, x, 1.25, 0, { sides: 6 });
        b.box(0.5, 0.4, 0.46, '#8a6a4a', 0.55, 0.75, 0);
        for (const [x, y, color] of [
            [1.3, 1.9, '#8a3f74'],
            [1.65, 2.25, '#8f7a3a'],
            [1.05, 2.4, '#3a6f84'],
            [1.5, 1.55, '#4f8068'],
        ] as const) {
            b.add(ball(0.25, 14), color, {
                pos: [x, y, 0],
                scale: [1, 1.16, 1],
            });
            b.cyl(0.008, 0.008, y - 0.3, '#b9b0e0', x, 0.02, 0, { sides: 4 });
        }
    }),
});
