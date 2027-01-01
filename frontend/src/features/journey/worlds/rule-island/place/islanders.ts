/** The people of the island in the parts that move, looking towards +z, after their portraits. */
import {
    CapsuleGeometry,
    ConeGeometry,
    SphereGeometry,
    TorusGeometry,
    type BufferGeometry,
} from 'three';
import { newId, type Batch } from '@/features/town/engine/batch';
import type { Pose } from '../../../data/types';
import { ball, BLUSH, INK, make, WHITE } from '../../../street/engine/models';
import type { cast } from '../cast';

export type Islander = keyof typeof cast;
/** Heights of the joints, and how wide they stand. */
export const JOINTS = { hip: 0.56, neck: 1.02, arm: 0.94, hips: 0.11 };

type Face = {
    /** How the brows lean: below zero is cross, above is worried. */
    brow: number;
    eyes: 'open' | 'wide' | 'shut' | 'half';
    mouth: 'smile' | 'flat' | 'open' | 'laugh' | 'sad';
    sweat?: boolean;
};
const FACES: Partial<Record<Pose, Face>> = {
    calm: { brow: 0.08, eyes: 'open', mouth: 'smile' },
    happy: { brow: 0.15, eyes: 'open', mouth: 'laugh' },
    proud: { brow: 0.1, eyes: 'shut', mouth: 'smile' },
    cross: { brow: -0.55, eyes: 'open', mouth: 'flat' },
    nervous: { brow: 0.55, eyes: 'wide', mouth: 'open', sweat: true },
    worried: { brow: 0.55, eyes: 'wide', mouth: 'sad' },
    panic: { brow: 0.5, eyes: 'wide', mouth: 'open', sweat: true },
    sleepy: { brow: 0.1, eyes: 'half', mouth: 'flat' },
    tired: { brow: 0.3, eyes: 'half', mouth: 'flat' },
    surprised: { brow: 0.35, eyes: 'wide', mouth: 'open' },
    confused: { brow: 0.3, eyes: 'wide', mouth: 'flat' },
    sad: { brow: 0.6, eyes: 'open', mouth: 'sad' },
};
export const usualOf: Record<Islander, Pose> = {
    kien: 'cross',
    hanh: 'cross',
    bao: 'sleepy',
    yen: 'calm',
    noise: 'happy',
};

type Look = {
    skin: string;
    hair: string;
    top: string;
    trim: string;
    legs: string;
    shoes: string;
    /** Trousers end above the knee. */
    shorts?: boolean;
    /** Sleeves end above the elbow. */
    bare?: boolean;
    torso: (b: Batch) => void;
    head: (b: Batch, hair: number) => void;
    /** On one leg only. */
    bandage?: boolean;
};
const HAIR = '#2b1c26';
const SKIN = '#f0bb92';

/** A curly head: blobs around the crown. */
const curls = (
    b: Batch,
    color: string,
    id: number,
    spots: readonly number[][],
) => {
    for (const [x, y, z, r] of spots)
        b.blob(r, color, x, y, z, { facets: 1, id });
};
const cap = (b: Batch, color: string, id: number, back = -0.42) =>
    b.add(
        new SphereGeometry(0.262, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
        color,
        { pos: [0, 0.215, -0.022], rot: [back, 0, 0], id },
    );

const LOOKS: Record<Islander, Look> = {
    kien: {
        skin: '#e9ae82',
        hair: HAIR,
        top: '#fff6ea',
        trim: '#e6d5c6',
        legs: '#3f6fb8',
        shoes: '#6b4636',
        shorts: true,
        bare: true,
        torso(b) {
            b.box(0.02, 0.36, 0.02, '#d9c6b8', 0, 0.58, 0.212, {
                rot: [-0.11, 0, 0],
            });
            b.box(0.09, 0.09, 0.02, '#f3e3d4', -0.1, 0.78, 0.18, {
                rot: [-0.11, -0.3, 0],
            });
            for (const side of [-1, 1])
                b.box(0.015, 0.2, 0.015, INK, side * 0.045, 0.78, 0.18, {
                    rot: [-0.1, 0, side * 0.24],
                });
            b.box(0.055, 0.1, 0.05, '#e0312f', 0.01, 0.68, 0.225);
        },
        head(b, id) {
            cap(b, HAIR, id);
            curls(b, HAIR, id, [
                [-0.17, 0.36, 0.11, 0.09],
                [-0.04, 0.42, 0.14, 0.1],
                [0.1, 0.4, 0.12, 0.1],
                [0.2, 0.33, 0.06, 0.08],
                [-0.22, 0.27, 0, 0.08],
                [0.22, 0.24, -0.06, 0.09],
                [0, 0.44, -0.04, 0.12],
            ]);
            // His moustache
            for (const side of [-1, 1])
                b.add(new CapsuleGeometry(0.02, 0.055, 3, 8), HAIR, {
                    pos: [side * 0.042, 0.13, 0.232],
                    rot: [0, side * 0.2, side * (Math.PI / 2 + 0.3)],
                });
        },
    },
    hanh: {
        skin: SKIN,
        hair: HAIR,
        top: '#ee6326',
        trim: '#c94a14',
        legs: '#38336b',
        shoes: '#a9a3ad',
        bare: true,
        bandage: true,
        torso(b) {
            b.add(new TorusGeometry(0.1, 0.02, 6, 16), '#c94a14', {
                pos: [0, 0.99, 0],
                rot: [Math.PI / 2, 0, 0],
            });
        },
        head(b, id) {
            cap(b, HAIR, id);
            b.add(new TorusGeometry(0.248, 0.032, 6, 22), '#d3202e', {
                pos: [0, 0.295, -0.01],
                rot: [Math.PI / 2 - 0.16, 0, 0],
            });
            for (const turn of [-0.5, 0.15])
                b.box(
                    0.07,
                    0.17,
                    0.025,
                    '#d3202e',
                    -0.06 + turn * 0.2,
                    0.12,
                    -0.27,
                    {
                        rot: [-0.3, 0, turn],
                    },
                );
            curls(b, HAIR, id, [
                [-0.12, 0.43, 0.12, 0.08],
                [0.02, 0.46, 0.13, 0.08],
                [0.14, 0.41, 0.1, 0.07],
            ]);
            // A pony tail
            b.blob(0.13, HAIR, 0, 0.42, -0.27, { facets: 1, id });
            b.blob(0.1, HAIR, 0.02, 0.3, -0.35, { facets: 1, id });
        },
    },
    bao: {
        skin: SKIN,
        hair: HAIR,
        top: '#8b2f87',
        trim: '#6e2270',
        legs: '#4a3a46',
        shoes: '#f4ead8',
        torso(b) {
            b.cyl(0.235, 0.24, 0.07, '#6e2270', 0, 0.53, 0, { sides: 16 });
            b.box(0.22, 0.12, 0.05, '#7b2a78', 0, 0.58, 0.195, {
                rot: [-0.1, 0, 0],
            });
            b.add(new TorusGeometry(0.14, 0.055, 7, 14), '#7b2a78', {
                pos: [0, 0.97, -0.05],
                rot: [Math.PI / 2 - 0.35, 0, 0],
            });
            for (const side of [-1, 1]) {
                b.box(0.014, 0.15, 0.014, '#f2d9a8', side * 0.05, 0.76, 0.19, {
                    rot: [-0.12, 0, 0],
                });
                // Headphones around his neck
                b.cyl(0.075, 0.075, 0.06, '#f4ead8', side * 0.17, 0.95, 0.1, {
                    rot: [0, 0, Math.PI / 2],
                    sides: 12,
                });
            }
            b.add(new TorusGeometry(0.18, 0.02, 6, 18, Math.PI), '#f4ead8', {
                pos: [0, 0.99, 0.07],
                rot: [-Math.PI / 2, 0, 0],
            });
        },
        head(b, id) {
            cap(b, HAIR, id, -0.5);
            curls(b, HAIR, id, [
                [-0.12, 0.44, 0.1, 0.09],
                [0.02, 0.47, 0.11, 0.1],
                [0.14, 0.43, 0.08, 0.09],
                [0.02, 0.48, -0.04, 0.12],
            ]);
        },
    },
    yen: {
        skin: SKIN,
        hair: '#33202c',
        top: '#a9bff0',
        trim: '#8ea5dd',
        legs: '#a9bff0',
        shoes: '#fff6ea',
        bare: true,
        torso(b) {
            b.cyl(0.2, 0.27, 0.16, '#a9bff0', 0, 0.44, 0, { sides: 16 });
            b.box(0.016, 0.34, 0.02, '#7d93cf', 0, 0.6, 0.212, {
                rot: [-0.11, 0, 0],
            });
            for (const side of [-1, 1])
                b.box(0.1, 0.09, 0.02, '#8ea5dd', side * 0.12, 0.5, 0.2);
            // The scarf around her throat
            b.add(new TorusGeometry(0.11, 0.05, 7, 16), '#fff1e0', {
                pos: [0, 0.99, 0.01],
                rot: [Math.PI / 2 - 0.1, 0, 0],
            });
            b.box(0.1, 0.24, 0.045, '#fff1e0', 0.07, 0.74, 0.2, {
                rot: [-0.1, 0, 0.1],
            });
        },
        head(b, id) {
            cap(b, '#33202c', id, -0.36);
            curls(b, '#33202c', id, [
                [-0.2, 0.3, 0.1, 0.07],
                [0.2, 0.3, 0.1, 0.07],
                [0, 0.14, -0.26, 0.13],
                [-0.13, 0.4, 0.14, 0.08],
                [0.12, 0.4, 0.14, 0.08],
            ]);
            b.cyl(0.19, 0.16, 0.12, '#c3d3fa', 0, 0.42, 0, {
                rot: [-0.12, 0, 0],
            });
            b.cyl(0.165, 0.165, 0.035, '#8ea5dd', 0, 0.42, 0.005, {
                rot: [-0.12, 0, 0],
            });
        },
    },
    noise: {
        skin: '#f2c6a4',
        hair: '#f6f1f4',
        top: '#3b3257',
        trim: '#e8b93a',
        legs: '#4b4168',
        shoes: '#2b2336',
        torso(b) {
            b.box(0.17, 0.34, 0.03, '#fff6ea', 0, 0.6, 0.195, {
                rot: [-0.11, 0, 0],
            });
            for (const y of [0.66, 0.76])
                b.add(ball(0.018, 8), '#e8b93a', { pos: [0, y, 0.222] });
            for (const side of [-1, 1]) {
                b.box(0.085, 0.34, 0.03, '#2e2747', side * 0.11, 0.6, 0.2, {
                    rot: [-0.11, 0, side * 0.12],
                });
                // The tails of his coat
                b.box(0.13, 0.36, 0.05, '#3b3257', side * 0.09, 0.27, -0.19, {
                    rot: [0.12, 0, 0],
                });
                b.add(new ConeGeometry(0.05, 0.09, 5), '#c5303f', {
                    pos: [side * 0.05, 0.96, 0.15],
                    rot: [0, 0, side * (Math.PI / 2)],
                });
            }
        },
        head(b, id) {
            // White hair that stands up everywhere
            for (let i = 0; i < 13; i++) {
                const a = (i / 13) * Math.PI * 2;
                const far = Math.cos(a) > 0.55 ? 0.19 : 0.25;
                b.add(new ConeGeometry(0.085, 0.24, 7), '#f6f1f4', {
                    pos: [
                        Math.sin(a) * far,
                        0.33,
                        Math.cos(a) * far * 0.8 - 0.05,
                    ],
                    rot: [Math.cos(a) * 0.9, 0, -Math.sin(a) * 0.95],
                    id,
                });
            }
            b.blob(0.2, '#f6f1f4', 0, 0.36, -0.06, { facets: 1, id });
            for (const side of [-1, 1])
                b.add(new CapsuleGeometry(0.022, 0.07, 3, 8), '#f6f1f4', {
                    pos: [side * 0.05, 0.125, 0.235],
                    rot: [0, 0, side * (Math.PI / 2 + 0.35)],
                });
        },
    },
};

function buildFace({ brow, eyes, mouth, sweat }: Face, hair: string) {
    return make((b) => {
        for (const side of [-1, 1]) {
            const x = side * 0.1;
            b.box(0.09, 0.024, 0.02, hair, x, brow < 0 ? 0.255 : 0.282, 0.226, {
                rot: [0, side * 0.35, side * -brow],
            });
            if (eyes === 'shut')
                b.add(new TorusGeometry(0.032, 0.01, 5, 10, Math.PI), INK, {
                    pos: [x, 0.195, 0.222],
                    rot: [0, side * 0.35, 0],
                });
            else {
                if (eyes === 'wide')
                    b.add(ball(0.047, 12), WHITE, {
                        pos: [x, 0.205, 0.212],
                        scale: [1, 1.15, 0.45],
                    });
                b.add(ball(eyes === 'wide' ? 0.021 : 0.03, 10), INK, {
                    pos: [
                        x,
                        eyes === 'half' ? 0.195 : 0.205,
                        eyes === 'wide' ? 0.233 : 0.226,
                    ],
                    scale: [0.85, eyes === 'half' ? 0.55 : 1.3, 0.5],
                });
                if (eyes === 'half')
                    b.box(0.085, 0.014, 0.02, INK, x, 0.208, 0.229, {
                        rot: [0, side * 0.35, 0],
                    });
            }
        }
        if (mouth === 'smile' || mouth === 'sad')
            b.add(new TorusGeometry(0.042, 0.011, 5, 12, Math.PI), INK, {
                pos: [0, mouth === 'sad' ? 0.065 : 0.1, 0.222],
                rot: [0.2, 0, mouth === 'sad' ? 0 : Math.PI],
            });
        if (mouth === 'flat') b.box(0.07, 0.016, 0.02, INK, 0, 0.078, 0.22);
        if (mouth === 'open')
            b.add(ball(0.036, 10), INK, {
                pos: [0, 0.078, 0.215],
                scale: [1, 1.2, 0.5],
            });
        if (mouth === 'laugh')
            b.add(ball(0.05, 12), '#7f1d3c', {
                pos: [0, 0.088, 0.208],
                scale: [1.1, 0.8, 0.5],
            });
        if (sweat)
            for (const [x, y, z, r] of [
                [0.215, 0.27, 0.14, 0.03],
                [-0.235, 0.18, 0.1, 0.022],
            ])
                b.add(ball(r, 8), '#9fdcf5', {
                    pos: [x, y, z],
                    scale: [0.8, 1.4, 0.8],
                });
    });
}

export type Parts = {
    torso: BufferGeometry;
    head: BufferGeometry;
    /** It takes no light of its own, or black hair would look grey. */
    hair: BufferGeometry;
    faces: Partial<Record<Pose, BufferGeometry>>;
    legs: readonly BufferGeometry[];
    arm: BufferGeometry;
};
export function buildIslander(who: Islander): Parts {
    const look = LOOKS[who];
    const { skin, top, trim } = look;
    const faces: Partial<Record<Pose, BufferGeometry>> = {};
    for (const [pose, face] of Object.entries(FACES) as [Pose, Face][])
        faces[pose] = buildFace(face, look.hair);
    return {
        torso: make((b) => {
            b.cyl(0.175, 0.225, 0.42, top, 0, 0.56, 0, { sides: 16 });
            b.cyl(0.1, 0.17, 0.07, top, 0, 0.94, 0, { sides: 16 });
            b.cyl(0.228, 0.222, 0.05, trim, 0, 0.53, 0, { sides: 16 });
            b.cyl(0.075, 0.08, 0.08, skin, 0, 0.98, 0, { sides: 10 });
            look.torso(b);
        }),
        head: make((b) => {
            const id = newId();
            b.add(ball(0.235, 20), skin, { pos: [0, 0.2, 0], id });
            b.add(ball(0.03, 8), '#dd9d74', { pos: [0, 0.155, 0.234], id });
            for (const side of [-1, 1]) {
                b.add(ball(0.045, 10), skin, {
                    pos: [side * 0.232, 0.17, 0],
                    id,
                });
                b.add(ball(0.038, 10), BLUSH, {
                    pos: [side * 0.15, 0.12, 0.176],
                    scale: [1, 0.6, 0.4],
                    id,
                });
            }
        }),
        hair: make((b) => look.head(b, newId())),
        faces,
        legs: [-1, 1].map((side) =>
            make((b) => {
                if (look.shorts) {
                    b.cyl(0.1, 0.125, 0.3, look.legs, 0, -0.29, 0, {
                        sides: 12,
                    });
                    b.add(new CapsuleGeometry(0.058, 0.16, 4, 10), skin, {
                        pos: [0, -0.38, 0],
                    });
                } else {
                    b.add(new CapsuleGeometry(0.095, 0.27, 4, 10), look.legs, {
                        pos: [0, -0.2, 0],
                    });
                    b.cyl(0.085, 0.07, 0.06, look.legs, 0, -0.44, 0, {
                        sides: 10,
                    });
                }
                if (look.bandage && side > 0)
                    b.cyl(0.082, 0.088, 0.1, '#fff6ea', 0, -0.49, 0.005, {
                        sides: 10,
                    });
                b.add(ball(0.095, 12), look.shoes, {
                    pos: [0, -0.5, 0.05],
                    scale: [0.85, 0.62, 1.45],
                });
            }),
        ),
        arm: make((b) => {
            const id = newId();
            if (look.bare) {
                b.cyl(0.072, 0.082, 0.15, top, 0, -0.14, 0, { sides: 10 });
                b.add(new CapsuleGeometry(0.046, 0.18, 4, 10), skin, {
                    pos: [0, -0.2, 0],
                    id,
                });
            } else
                b.add(new CapsuleGeometry(0.072, 0.2, 4, 10), top, {
                    pos: [0, -0.14, 0],
                });
            b.add(ball(0.057, 10), skin, { pos: [0, -0.33, 0], id });
        }),
    };
}

/** A sheep, in the parts that move. Its face looks towards +z. */
export function buildSheep() {
    return {
        body: make((b) => {
            const id = newId();
            for (const [x, y, z, r] of [
                [0, 0.36, 0, 0.25],
                [0, 0.38, -0.17, 0.2],
                [0, 0.39, 0.15, 0.2],
                [-0.13, 0.34, 0.06, 0.16],
                [0.13, 0.34, 0.06, 0.16],
                [-0.12, 0.34, -0.12, 0.16],
                [0.12, 0.34, -0.12, 0.16],
                [0, 0.52, 0.02, 0.16],
            ])
                b.blob(r, '#fff8ee', x, y, z, { facets: 2, id });
            b.blob(0.07, '#fff8ee', 0, 0.42, -0.37, { facets: 1 });
        }),
        head: make((b) => {
            const id = newId();
            b.add(ball(0.12, 14), '#4b3a52', {
                pos: [0, 0, 0.05],
                scale: [0.85, 1, 1.15],
                id,
            });
            for (const side of [-1, 1]) {
                b.add(ball(0.05, 8), '#4b3a52', {
                    pos: [side * 0.13, 0.02, -0.01],
                    scale: [1.5, 0.55, 0.8],
                    rot: [0, 0, side * -0.35],
                    id,
                });
                b.add(ball(0.026, 8), WHITE, {
                    pos: [side * 0.055, 0.035, 0.155],
                });
                b.add(ball(0.014, 8), INK, {
                    pos: [side * 0.055, 0.035, 0.177],
                });
            }
            const wool = newId();
            for (const [x, y, z] of [
                [-0.05, 0.11, 0.02],
                [0.05, 0.11, 0.02],
                [0, 0.14, -0.01],
            ])
                b.blob(0.065, '#fff8ee', x, y, z, { facets: 1, id: wool });
        }),
        legs: [-1, 1].map((half) =>
            make((b) => {
                for (const [x, z] of [
                    [half * 0.1, 0.13],
                    [-half * 0.1, -0.15],
                ])
                    b.cyl(0.035, 0.032, 0.2, '#4b3a52', x, -0.2, z, {
                        sides: 7,
                    });
            }),
        ),
    };
}
