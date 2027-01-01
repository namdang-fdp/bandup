/** The people of the market in the parts that move, looking towards +z, after their portraits. */
import {
    CapsuleGeometry,
    ConeGeometry,
    SphereGeometry,
    TorusGeometry,
    type BufferGeometry,
} from 'three';
import { newId, type Batch } from '@/features/town/engine/batch';
import { ball, BLUSH, INK, make, WHITE } from '../../../street/engine/models';

export type Folk = 'phuc' | 'nga' | 'na' | 'long';
/** What their faces and arms do: the names of their portraits. */
export type Moods = {
    phuc: 'panic' | 'confused' | 'happy';
    nga: 'busy' | 'surprised' | 'laugh';
    na: 'smirk' | 'panic' | 'proud';
    long: 'calm' | 'wary' | 'shy';
};
export type Mood = Moods[Folk];

type Eyes = 'open' | 'wide' | 'shut' | 'down' | 'wink';
type Mouth = 'smile' | 'laugh' | 'gasp' | 'flat' | 'wavy';
type Face = { eyes: Eyes; mouth: Mouth; brow: number; sweat?: boolean };
/** How far each arm is lifted, and how far out: left, right. */
type Arms = readonly [lift: number, out: number][];

const SKIN = '#f3bd8f';
const HAIR = '#33212f';
const PLUM = '#6b3d6e';
const FLOUR = '#fff6ea';

export const MOODS: Record<Mood, { face: Face; arms?: Arms }> = {
    panic: {
        face: { eyes: 'wide', mouth: 'gasp', brow: 0.5, sweat: true },
        arms: [
            [2.5, 0.35],
            [2.5, 0.35],
        ],
    },
    confused: {
        face: { eyes: 'open', mouth: 'flat', brow: 0.35 },
        arms: [
            [0, 0.3],
            [2, -0.25],
        ],
    },
    happy: { face: { eyes: 'shut', mouth: 'smile', brow: 0.1 } },
    busy: { face: { eyes: 'open', mouth: 'smile', brow: 0.1 } },
    surprised: {
        face: { eyes: 'wide', mouth: 'gasp', brow: 0.3 },
        arms: [
            [0.9, 0.5],
            [0.9, 0.5],
        ],
    },
    laugh: {
        face: { eyes: 'shut', mouth: 'laugh', brow: 0.15 },
        arms: [
            [0, 0.5],
            [1.9, -0.2],
        ],
    },
    smirk: {
        face: { eyes: 'wink', mouth: 'smile', brow: 0 },
        arms: [
            [0, 0.5],
            [1.7, 0.4],
        ],
    },
    proud: {
        face: { eyes: 'shut', mouth: 'laugh', brow: 0.1 },
        arms: [
            [2.8, 0.4],
            [2.8, 0.4],
        ],
    },
    calm: {
        face: { eyes: 'open', mouth: 'smile', brow: 0.1 },
        arms: [
            [0, 0.12],
            [1, 0.5],
        ],
    },
    wary: {
        face: { eyes: 'down', mouth: 'flat', brow: 0.45 },
        arms: [
            [1.5, -0.35],
            [1.5, -0.35],
        ],
    },
    shy: {
        face: { eyes: 'shut', mouth: 'wavy', brow: 0.4 },
        arms: [
            [0.5, -0.3],
            [0.5, -0.3],
        ],
    },
};
export const moodsOf: { [W in Folk]: readonly Moods[W][] } = {
    phuc: ['panic', 'confused', 'happy'],
    nga: ['busy', 'surprised', 'laugh'],
    na: ['smirk', 'panic', 'proud'],
    long: ['calm', 'wary', 'shy'],
};

function face({ eyes, mouth, brow, sweat }: Face, moustache: boolean) {
    return make((b) => {
        for (const side of [-1, 1]) {
            const x = side * 0.095;
            b.box(0.09, 0.024, 0.02, HAIR, x, 0.285 + brow * 0.03, 0.222, {
                rot: [0, side * 0.35, side * -brow],
            });
            const shut = eyes === 'shut' || (eyes === 'wink' && side < 0);
            if (shut)
                b.add(new TorusGeometry(0.032, 0.011, 5, 10, Math.PI), INK, {
                    pos: [x, 0.196, 0.226],
                    rot: [0, side * 0.3, 0],
                });
            else if (eyes === 'down')
                b.box(0.06, 0.018, 0.02, INK, x, 0.19, 0.224, {
                    rot: [0, side * 0.3, side * -0.2],
                });
            else {
                if (eyes === 'wide')
                    b.add(ball(0.05, 12), WHITE, {
                        pos: [x, 0.212, 0.208],
                        scale: [1, 1.2, 0.45],
                    });
                b.add(ball(eyes === 'wide' ? 0.022 : 0.03, 10), INK, {
                    pos: [x, 0.212, eyes === 'wide' ? 0.233 : 0.224],
                    scale: [0.85, 1.35, 0.5],
                });
            }
        }
        const low = moustache ? 0.066 : 0.1;
        if (moustache)
            for (const side of [-1, 1])
                b.add(new CapsuleGeometry(0.022, 0.07, 4, 8), HAIR, {
                    pos: [side * 0.045, 0.118, 0.242],
                    rot: [0, side * 0.3, Math.PI / 2 + side * 0.25],
                });
        if (mouth === 'smile')
            b.add(new TorusGeometry(0.042, 0.011, 5, 12, Math.PI), INK, {
                pos: [0, low + 0.012, 0.225],
                rot: [0.25, 0, Math.PI],
            });
        if (mouth === 'flat')
            b.box(0.07, 0.016, 0.02, INK, 0, low - 0.014, 0.222);
        if (mouth === 'wavy')
            for (const side of [-1, 1])
                b.add(new TorusGeometry(0.02, 0.009, 5, 8, Math.PI), INK, {
                    pos: [side * 0.02, low, 0.226],
                    rot: [0, 0, side > 0 ? Math.PI : 0],
                });
        if (mouth === 'laugh' || mouth === 'gasp') {
            const wide = mouth === 'laugh';
            b.add(ball(0.042, 12), '#8c2743', {
                pos: [0, low - 0.012, 0.212],
                scale: wide ? [1.35, 0.85, 0.5] : [0.85, 1.05, 0.5],
            });
        }
        if (sweat)
            for (const side of [-1, 1])
                b.add(ball(0.026, 8), '#bfe9fb', {
                    pos: [side * 0.27, 0.34, 0.1],
                    scale: [0.8, 1.5, 0.8],
                });
    });
}

/** Skin, ears, cheeks and a nose. */
function bare(b: Batch, r = 0.235) {
    const skin = newId();
    b.add(ball(r, 20), SKIN, { pos: [0, 0.2, 0], id: skin });
    b.add(ball(0.03, 8), '#e9a87c', { pos: [0, 0.155, r], id: skin });
    for (const side of [-1, 1]) {
        b.add(ball(0.045, 10), SKIN, {
            pos: [side * r, 0.18, 0],
            id: skin,
        });
        b.add(ball(0.04, 10), BLUSH, {
            pos: [side * 0.15, 0.13, r - 0.064],
            scale: [1, 0.6, 0.4],
            id: skin,
        });
    }
}
/** Hair over the back and the top of the head. */
const mop = (b: Batch, id = newId(), tilt = -0.5) => {
    b.add(
        new SphereGeometry(0.262, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.54),
        HAIR,
        { pos: [0, 0.215, -0.02], rot: [tilt, 0, 0], id },
    );
    return id;
};
const leg = (color: string, shoes: string, long: number, r = 0.08) =>
    make((b) => {
        b.cyl(r, r * 1.15, long - 0.1, color, 0, 0.1 - long, 0, { sides: 12 });
        b.box(r * 1.8, 0.09, r * 3.1, shoes, 0, -long, 0.035);
    });
const arm = (color: string, long: number, r = 0.058) =>
    make((b) => {
        b.add(new CapsuleGeometry(r, long * 0.5, 4, 10), color, {
            pos: [0, -long * 0.3, 0],
        });
        b.add(new CapsuleGeometry(r * 0.78, long * 0.3, 4, 10), SKIN, {
            pos: [0, -long * 0.72, 0],
        });
        b.add(ball(r * 1.12, 10), SKIN, { pos: [0, -long * 0.98, 0.01] });
    });

export type Body = {
    /** Heights of the joints, and how far apart legs and arms are. */
    hip: number;
    neck: number;
    shoulder: number;
    hips: number;
    wide: number;
    torso: BufferGeometry;
    head: BufferGeometry;
    hair: BufferGeometry;
    leg: BufferGeometry;
    arm: BufferGeometry;
    faces: Partial<Record<Mood, BufferGeometry>>;
};
const facesOf = (who: Folk) =>
    Object.fromEntries(
        moodsOf[who].map((mood) => [
            mood,
            face(MOODS[mood].face, who === 'phuc' || who === 'long'),
        ]),
    );

/** Flowers on cloth, scattered the same way each time. */
const petals = (b: Batch, r: number, y0: number, y1: number, z: number) => {
    for (let i = 0; i < 9; i++) {
        const a = (((i * 0.618) % 1) - 0.5) * 1.5;
        const y = y0 + ((i * 0.37) % 1) * (y1 - y0);
        b.add(ball(0.027, 8), '#e9537f', {
            pos: [Math.sin(a) * r, y, Math.cos(a) * r + z],
            scale: [1, 1, 0.5],
        });
    }
};

const BUILD: Record<Folk, () => Omit<Body, 'faces'>> = {
    phuc: () => ({
        hip: 0.5,
        neck: 1.14,
        shoulder: 1.05,
        hips: 0.15,
        wide: 0.31,
        torso: make((b) => {
            b.add(ball(0.33, 22), '#cfd8c0', {
                pos: [0, 0.78, 0],
                scale: [1, 1.18, 0.9],
            });
            b.cyl(0.2, 0.3, 0.16, '#cfd8c0', 0, 0.98, 0, { sides: 18 });
            // An apron full of flour
            const cloth = newId();
            b.add(
                new SphereGeometry(0.345, 20, 14, -0.15, Math.PI + 0.3),
                FLOUR,
                { pos: [0, 0.76, 0.015], scale: [1, 1.15, 0.94], id: cloth },
            );
            b.cyl(0.3, 0.33, 0.28, FLOUR, 0, 0.36, 0.02, {
                sides: 18,
                id: cloth,
            });
            b.box(0.26, 0.15, 0.03, '#eadccf', 0, 0.56, 0.325);
            b.add(new TorusGeometry(0.32, 0.018, 5, 22), '#d8c3b4', {
                pos: [0, 0.68, 0],
                rot: [Math.PI / 2, 0, 0],
            });
        }),
        head: make((b) => {
            bare(b, 0.25);
            b.add(ball(0.045, 8), FLOUR, {
                pos: [0.17, 0.2, 0.17],
                scale: [1, 0.7, 0.4],
            });
        }),
        hair: make((b) => {
            const hair = newId();
            for (const side of [-1, 1])
                b.blob(0.09, '#5b4a5c', side * 0.2, 0.25, -0.05, {
                    facets: 1,
                    id: hair,
                });
            b.blob(0.16, '#5b4a5c', 0, 0.2, -0.13, { facets: 1, id: hair });
            b.cyl(0.24, 0.225, 0.13, WHITE, 0, 0.34, -0.02, { sides: 18 });
            const puff = newId();
            for (let i = 0; i < 6; i++) {
                const a = (i / 6) * Math.PI * 2;
                b.add(ball(0.14, 12), WHITE, {
                    pos: [Math.sin(a) * 0.15, 0.53, Math.cos(a) * 0.15 - 0.02],
                    id: puff,
                });
            }
            b.add(ball(0.17, 12), WHITE, { pos: [0, 0.6, -0.02], id: puff });
        }),
        leg: leg('#7a4a3e', '#5b3329', 0.5, 0.115),
        arm: arm('#cfd8c0', 0.52, 0.082),
    }),
    nga: () => ({
        hip: 0.5,
        neck: 1.02,
        shoulder: 0.94,
        hips: 0.1,
        wide: 0.215,
        torso: make((b) => {
            b.cyl(0.15, 0.2, 0.44, '#a982cf', 0, 0.52, 0, { sides: 16 });
            b.cyl(0.19, 0.24, 0.2, PLUM, 0, 0.38, 0, { sides: 16 });
            b.cyl(0.09, 0.15, 0.08, '#8f67b8', 0, 0.94, 0, { sides: 14 });
            const cloth = newId();
            b.add(
                new SphereGeometry(0.222, 18, 12, 0, Math.PI, 0.5, 1.9),
                '#ffe9c9',
                { pos: [0, 0.68, 0.01], scale: [0.86, 1.25, 0.95], id: cloth },
            );
            b.cyl(0.19, 0.25, 0.3, '#ffe9c9', 0, 0.34, 0.03, {
                sides: 16,
                id: cloth,
            });
            petals(b, 0.215, 0.42, 0.86, 0.02);
        }),
        head: make((b) => bare(b)),
        hair: make((b) => {
            const hair = mop(b);
            b.add(ball(0.11, 12), HAIR, { pos: [0, 0.08, -0.25], id: hair });
            b.add(new ConeGeometry(0.47, 0.3, 24), '#f2d38c', {
                pos: [0, 0.5, -0.03],
                rot: [-0.12, 0, 0],
            });
            b.add(new TorusGeometry(0.47, 0.014, 5, 26), '#c99b52', {
                pos: [0, 0.35, -0.01],
                rot: [Math.PI / 2 - 0.12, 0, 0],
            });
            for (const side of [-1, 1])
                b.box(0.022, 0.26, 0.022, '#c23b78', side * 0.235, 0.05, 0.06);
        }),
        leg: leg(PLUM, '#5b3149', 0.5, 0.092),
        arm: arm('#a982cf', 0.46),
    }),
    long: () => ({
        hip: 0.66,
        neck: 1.2,
        shoulder: 1.13,
        hips: 0.085,
        wide: 0.205,
        torso: make((b) => {
            b.cyl(0.16, 0.16, 0.46, '#f2d9c0', 0, 0.68, 0, { sides: 16 });
            b.cyl(0.172, 0.168, 0.42, '#54354a', 0, 0.68, -0.006, {
                sides: 16,
            });
            b.box(0.07, 0.3, 0.05, '#f2d9c0', 0, 0.82, 0.146);
            b.cyl(0.075, 0.13, 0.09, '#f2d9c0', 0, 1.1, 0, { sides: 14 });
            // The tape around his neck
            for (const side of [-1, 1])
                b.box(0.04, 0.46, 0.02, '#fbd452', side * 0.085, 0.66, 0.166);
            b.add(new TorusGeometry(0.1, 0.022, 5, 14), '#fbd452', {
                pos: [0, 1.15, -0.01],
                rot: [Math.PI / 2, 0, 0],
            });
            for (const y of [0.72, 0.8, 0.88])
                b.add(ball(0.013, 6), '#2b1c26', { pos: [0, y, 0.176] });
            // Pins on a red cushion
            b.add(ball(0.06, 10), '#d33a4c', { pos: [-0.26, 0.96, 0.03] });
            for (const [x, c] of [
                [-0.29, '#fbd452'],
                [-0.26, WHITE],
                [-0.23, '#4f7fc4'],
            ] as const)
                b.add(ball(0.016, 6), c, { pos: [x, 1.045, 0.03] });
        }),
        head: make((b) => bare(b, 0.22)),
        hair: make((b) => {
            const hair = mop(b, newId(), -0.55);
            for (const [x, y, z, r] of [
                [0.1, 0.43, 0.13, 0.085],
                [-0.03, 0.455, 0.14, 0.09],
                [-0.15, 0.4, 0.1, 0.075],
            ])
                b.blob(r, HAIR, x, y, z, { facets: 1, id: hair });
        }),
        leg: leg('#5d5568', '#5b3329', 0.66, 0.075),
        arm: arm('#f2d9c0', 0.54, 0.052),
    }),
    na: () => ({
        hip: 0.46,
        neck: 0.84,
        shoulder: 0.78,
        hips: 0.085,
        wide: 0.185,
        torso: make((b) => {
            b.cyl(0.13, 0.17, 0.4, WHITE, 0, 0.44, 0, { sides: 16 });
            b.cyl(0.172, 0.172, 0.05, '#2f2f66', 0, 0.42, 0, { sides: 16 });
            b.cyl(0.08, 0.13, 0.07, '#e8e2f4', 0, 0.79, 0, { sides: 14 });
            b.box(0.035, 0.5, 0.02, '#f5b400', 0.01, 0.4, 0.158, {
                rot: [-0.1, 0, 0.55],
            });
            b.box(0.2, 0.17, 0.1, '#fbd452', -0.22, 0.32, 0.06);
            b.box(0.21, 0.07, 0.115, '#f5b400', -0.22, 0.43, 0.06);
        }),
        head: make((b) => bare(b)),
        hair: make((b) => {
            const hair = mop(b);
            for (const [x, z] of [
                [-0.1, 0.19],
                [0.02, 0.21],
                [0.13, 0.17],
            ])
                b.blob(0.075, HAIR, x, 0.385, z, { facets: 1, id: hair });
            for (const side of [-1, 1]) {
                for (let i = 0; i < 4; i++)
                    b.add(ball(0.055 - i * 0.004, 10), HAIR, {
                        pos: [
                            side * (0.235 + i * 0.012),
                            0.08 - i * 0.075,
                            0.02,
                        ],
                    });
                for (const turn of [-0.5, 0.5])
                    b.box(
                        0.085,
                        0.045,
                        0.03,
                        '#e2413f',
                        side * 0.275 + turn * 0.07,
                        -0.225,
                        0.03,
                        { rot: [0, 0, turn] },
                    );
            }
        }),
        leg: leg('#2f2f66', '#5b3149', 0.46, 0.08),
        arm: arm(WHITE, 0.4, 0.05),
    }),
};

export const buildFolk = (who: Folk): Body => ({
    ...BUILD[who](),
    faces: facesOf(who),
});
