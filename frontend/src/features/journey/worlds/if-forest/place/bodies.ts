/** Ms. Lam, Duy, Mrs. Bay, Pip and Colonel in the parts that move, looking towards +z, after their portraits. */
import {
    CapsuleGeometry,
    ConeGeometry,
    SphereGeometry,
    TorusGeometry,
    type BufferGeometry,
} from 'three';
import { newId, type Batch } from '@/features/town/engine/batch';
import { ball, BLUSH, INK, make, WHITE } from '../../../street/engine/models';

/** What their faces do: the names of their portraits. */
export type Moods = {
    lam: 'calm' | 'worried' | 'happy';
    duy: 'tired' | 'sad' | 'happy';
    bay: 'calm' | 'confused' | 'laugh';
    pip: 'smirk' | 'panic' | 'sad';
    colonel: 'proud' | 'wary' | 'shy';
};
export type FolkId = keyof Moods;

export type Body = {
    /** Heights of the joints, and how far legs and arms are from the middle. */
    hip: number;
    neck: number;
    /** Where the head turns, in front of the middle. */
    lean?: number;
    arm: number;
    hips: number;
    shoulders: number;
    torso: BufferGeometry;
    head: BufferGeometry;
    hair?: BufferGeometry;
    faces: Record<string, BufferGeometry>;
    leg: BufferGeometry;
    limb?: BufferGeometry;
    /** In the right hand. */
    held?: BufferGeometry;
    /** Sways behind: around this point. */
    tail?: { shape: BufferGeometry; y: number; z: number };
    /** Where a speech bubble points, over the neck. */
    eyes: number;
};

type Eyes = 'dot' | 'wide' | 'smile' | 'down' | 'squint';
type Mouth = 'smile' | 'open' | 'gasp' | 'frown' | 'flat';
type Face = {
    eyes: Eyes;
    mouth: Mouth;
    /** Brows: up in the middle is a worry. */
    brows?: number;
    brow?: string;
    sweat?: boolean;
    glasses?: boolean;
};
const arc = (r: number, tube = 0.011) =>
    new TorusGeometry(r, tube, 5, 12, Math.PI);
/** On a round head with its middle at `y` 0.2, how far in front something lies. */
const front = (r: number, x: number, y: number) =>
    Math.sqrt(Math.max(0, r * r - x * x - (y - 0.2) ** 2)) + 0.003;

/** Eyes, brows and a mouth on a head of radius `r`. */
function drawFace(
    b: Batch,
    r: number,
    { eyes, mouth, brows = 0, brow = '#3a2430', sweat, glasses }: Face,
) {
    for (const side of [-1, 1]) {
        const x = side * r * 0.4;
        const y = 0.205;
        const z = front(r, x, y);
        if (eyes === 'dot')
            b.add(ball(0.03, 10), INK, {
                pos: [x, y, z],
                scale: [0.85, 1.35, 0.5],
            });
        if (eyes === 'wide') {
            b.add(ball(0.05, 12), WHITE, {
                pos: [x, y, z - 0.01],
                scale: [0.95, 1.2, 0.45],
            });
            b.add(ball(0.022, 10), INK, {
                pos: [x + 0.008, y, z + 0.013],
                scale: [0.9, 1.1, 0.5],
            });
        }
        if (eyes === 'smile')
            b.add(arc(0.034, 0.012), INK, { pos: [x, y - 0.014, z + 0.004] });
        if (eyes === 'down')
            b.add(arc(0.034, 0.012), INK, {
                pos: [x, y + 0.005, z + 0.004],
                rot: [0, 0, Math.PI],
            });
        if (eyes === 'squint')
            b.box(0.07, 0.016, 0.02, INK, x, y - 0.01, z, {
                rot: [0, side * 0.3, side * 0.2],
            });
        const high = eyes === 'wide' ? 0.315 : 0.29;
        b.box(0.085, 0.02, 0.022, brow, x, high, front(r, x, high), {
            rot: [0, side * 0.35, side * -brows],
        });
        if (sweat)
            b.add(ball(0.026, 8), '#9fdcf5', {
                pos: [side * r * 0.95, 0.27 - side * 0.04, r * 0.45],
                scale: [0.8, 1.4, 0.8],
            });
        if (glasses)
            b.add(new TorusGeometry(0.07, 0.01, 5, 18), '#7d3a3f', {
                pos: [x, y - 0.01, z + 0.025],
                rot: [0, side * 0.3, 0],
            });
    }
    if (glasses) b.box(0.06, 0.013, 0.013, '#7d3a3f', 0, 0.195, r + 0.022);
    const low = 0.095;
    const z = front(r, 0, low);
    if (mouth === 'smile')
        b.add(arc(0.042), INK, {
            pos: [0, low + 0.02, z + 0.002],
            rot: [0.2, 0, Math.PI],
        });
    if (mouth === 'frown')
        b.add(arc(0.036), INK, { pos: [0, low - 0.018, z], rot: [0.2, 0, 0] });
    if (mouth === 'flat') b.box(0.062, 0.015, 0.02, INK, 0, low - 0.01, z);
    if (mouth === 'open' || mouth === 'gasp')
        b.add(ball(0.05, 12), '#a3283c', {
            pos: [0, low - 0.005, z - 0.008],
            scale: mouth === 'open' ? [1.1, 0.75, 0.45] : [0.6, 0.9, 0.45],
        });
}
const faces = <M extends string>(r: number, all: Record<M, Face>) =>
    Object.fromEntries(
        Object.entries(all).map(([mood, face]) => [
            mood,
            make((b) => drawFace(b, r, face as Face)),
        ]),
    ) as Record<M, BufferGeometry>;

/** A round head with ears, a nose and red cheeks. */
function drawHead(b: Batch, r: number, skin: string) {
    const id = newId();
    b.add(ball(r, 22), skin, { pos: [0, 0.2, 0], id });
    b.add(ball(0.028, 8), '#ee9f78', {
        pos: [0, 0.145, front(r, 0, 0.145)],
        id,
    });
    for (const side of [-1, 1]) {
        b.add(ball(0.045, 10), skin, {
            pos: [side * r * 0.98, 0.17, 0.01],
            id,
        });
        b.add(ball(0.04, 10), BLUSH, {
            pos: [side * r * 0.66, 0.125, front(r, r * 0.66, 0.125) - 0.008],
            scale: [1, 0.6, 0.4],
            id,
        });
    }
}
const limb = (sleeve: string, skin: string, r = 0.062) =>
    make((b) => {
        b.add(new CapsuleGeometry(r, 0.2, 4, 10), sleeve, {
            pos: [0, -0.14, 0],
        });
        b.add(ball(r * 0.9, 10), skin, { pos: [0, -0.31, 0] });
    });
const leg = (
    color: string,
    shoe: string,
    hip: number,
    { r = 0.085, sole }: { r?: number; sole?: string } = {},
) =>
    make((b) => {
        b.cyl(r, r * 0.95, hip - 0.1, color, 0, 0.1 - hip, 0, { sides: 12 });
        b.add(ball(0.088, 12), shoe, {
            pos: [0, 0.062 - hip, 0.045],
            scale: [0.9, 0.7, 1.5],
        });
        b.box(0.15, 0.035, 0.27, sole ?? shoe, 0, 0.002 - hip, 0.045);
    });

const MOSS = '#7d9a4c';
function buildLam(): Body {
    const skin = '#f5c39c';
    const R = 0.235;
    return {
        hip: 0.46,
        neck: 1,
        arm: 0.93,
        hips: 0.1,
        shoulders: 0.22,
        eyes: 0.22,
        torso: make((b) => {
            const coat = newId();
            b.cyl(0.17, 0.29, 0.66, MOSS, 0, 0.28, 0, { sides: 18, id: coat });
            b.add(ball(0.17, 14), MOSS, {
                pos: [0, 0.92, 0],
                scale: [1.15, 0.5, 0.95],
                id: coat,
            });
            b.box(0.11, 0.5, 0.02, '#e5cf9f', 0, 0.44, 0.222, {
                rot: [-0.17, 0, 0],
            });
            b.cyl(0.235, 0.245, 0.05, '#7a4f35', 0, 0.6, 0, { sides: 18 });
            b.box(0.07, 0.06, 0.03, '#f0b93f', 0, 0.595, 0.235);
            for (const side of [-1, 1]) {
                b.box(0.14, 0.12, 0.03, '#6c8740', side * 0.15, 0.38, 0.225, {
                    rot: [-0.15, side * 0.5, 0],
                });
                b.box(0.12, 0.05, 0.04, '#6c8740', side * 0.07, 0.93, 0.15, {
                    rot: [-0.5, side * 0.3, side * 0.5],
                });
            }
            // A bag on her back
            b.box(0.34, 0.4, 0.18, '#556f3b', 0, 0.55, -0.27);
            b.cyl(0.07, 0.07, 0.36, '#c98d55', 0, 0.99, -0.27, {
                rot: [0, 0, Math.PI / 2],
            });
        }),
        head: make((b) => drawHead(b, R, skin)),
        hair: make((b) => {
            const id = newId();
            for (const [x, y, z, r] of [
                [-0.19, 0.24, -0.06, 0.1],
                [0.19, 0.24, -0.06, 0.1],
                [0, 0.16, -0.2, 0.13],
                [-0.13, 0.33, 0.15, 0.07],
                [0.12, 0.34, 0.15, 0.07],
                // A bun, low in her neck
                [0.02, 0.02, -0.24, 0.1],
            ])
                b.blob(r, '#33222c', x, y, z, { facets: 1, id });
            // A soft hat
            const hat = newId();
            b.cyl(0.41, 0.45, 0.05, MOSS, 0, 0.33, -0.01, {
                sides: 22,
                rot: [-0.12, 0, 0],
                id: hat,
            });
            b.cyl(0.19, 0.26, 0.2, MOSS, 0, 0.36, -0.03, {
                sides: 18,
                rot: [-0.12, 0, 0],
                id: hat,
            });
            b.cyl(0.262, 0.266, 0.05, '#566f35', 0, 0.38, -0.03, {
                sides: 18,
                rot: [-0.12, 0, 0],
            });
        }),
        faces: faces<Moods['lam']>(R, {
            calm: { eyes: 'dot', mouth: 'smile', brows: 0.1 },
            worried: { eyes: 'wide', mouth: 'gasp', brows: 0.5 },
            happy: { eyes: 'smile', mouth: 'open', brows: 0.15 },
        }),
        leg: leg('#55603a', '#7a4632', 0.46),
        limb: limb(MOSS, skin),
        held: make((b) => {
            b.box(0.09, 0.19, 0.07, '#ee7a2e', 0, 0, 0);
            b.box(0.02, 0.17, 0.02, INK, 0.03, 0.18, 0);
            b.box(0.06, 0.05, 0.012, INK, 0, 0.1, 0.038);
        }),
    };
}

const ORANGE = '#ee7a33';
function buildDuy(): Body {
    const skin = '#f0b98c';
    const R = 0.235;
    return {
        hip: 0.54,
        neck: 1.06,
        arm: 0.98,
        hips: 0.1,
        shoulders: 0.225,
        eyes: 0.22,
        torso: make((b) => {
            const coat = newId();
            b.cyl(0.18, 0.225, 0.42, ORANGE, 0, 0.56, 0, {
                sides: 18,
                id: coat,
            });
            b.add(ball(0.17, 14), ORANGE, {
                pos: [0, 0.97, 0],
                scale: [1.18, 0.45, 0.95],
                id: coat,
            });
            b.add(new TorusGeometry(0.15, 0.055, 7, 16), '#d9642a', {
                pos: [0, 1.01, -0.03],
                rot: [Math.PI / 2 - 0.2, 0, 0],
            });
            b.box(0.13, 0.36, 0.03, '#fbe9cf', 0, 0.58, 0.195, {
                rot: [-0.1, 0, 0],
            });
            b.cyl(0.228, 0.228, 0.05, '#c8531f', 0, 0.55, 0, { sides: 18 });
            // His camera
            for (const side of [-1, 1])
                b.box(0.02, 0.26, 0.02, '#5a3a52', side * 0.085, 0.74, 0.2, {
                    rot: [-0.12, 0, side * -0.28],
                });
            b.box(0.19, 0.12, 0.08, '#4a4358', 0, 0.66, 0.25);
            b.cyl(0.05, 0.05, 0.07, '#6f677f', 0, 0.685, 0.31, {
                rot: [Math.PI / 2, 0, 0],
            });
            b.cyl(0.034, 0.034, 0.075, '#9fdcf5', 0, 0.69, 0.313, {
                rot: [Math.PI / 2, 0, 0],
            });
            b.box(0.34, 0.42, 0.2, '#5fa893', 0, 0.58, -0.27);
            b.box(0.24, 0.16, 0.07, '#4b8f7c', 0, 0.62, -0.39);
        }),
        head: make((b) => drawHead(b, R, skin)),
        hair: make((b) => {
            const id = newId();
            for (const [x, y, z, r] of [
                [-0.14, 0.38, 0.14, 0.1],
                [0, 0.42, 0.16, 0.1],
                [0.14, 0.39, 0.13, 0.1],
                [-0.22, 0.3, 0.02, 0.11],
                [0.22, 0.3, 0.02, 0.11],
                [-0.1, 0.47, 0, 0.13],
                [0.1, 0.48, 0, 0.13],
                [0, 0.41, -0.15, 0.15],
                [-0.15, 0.25, -0.16, 0.13],
                [0.15, 0.25, -0.16, 0.13],
                [0.02, 0.56, 0.05, 0.08],
                [-0.2, 0.48, -0.03, 0.07],
            ])
                b.blob(r, '#4a2f2c', x, y, z, { facets: 1, id });
        }),
        faces: faces<Moods['duy']>(R, {
            tired: { eyes: 'down', mouth: 'gasp', brows: 0.35, sweat: true },
            sad: { eyes: 'down', mouth: 'frown', brows: 0.55 },
            happy: { eyes: 'dot', mouth: 'open', brows: 0.2 },
        }),
        leg: leg('#a78763', '#f4ead8', 0.54, { sole: '#d9a066' }),
        limb: limb(ORANGE, skin),
    };
}

/** With `glasses` it is how she looks after Bu gave them to her. */
function buildBay(): Body {
    const skin = '#f3bd95';
    const PURPLE = '#9a56a8';
    const GREY = '#c3bcc9';
    const R = 0.245;
    return {
        hip: 0.4,
        neck: 0.88,
        arm: 0.81,
        hips: 0.11,
        shoulders: 0.22,
        eyes: 0.22,
        torso: make((b) => {
            const cloth = newId();
            b.cyl(0.17, 0.27, 0.46, PURPLE, 0, 0.38, 0, {
                sides: 18,
                id: cloth,
            });
            b.add(ball(0.17, 14), PURPLE, {
                pos: [0, 0.82, 0],
                scale: [1.15, 0.45, 0.95],
                id: cloth,
            });
            for (let i = 0; i < 4; i++)
                b.add(ball(0.016, 8), '#f0b93f', {
                    pos: [0, 0.47 + i * 0.1, 0.262 - i * 0.022],
                });
            // The checked scarf
            b.add(new TorusGeometry(0.15, 0.05, 7, 16), WHITE, {
                pos: [0, 0.86, -0.01],
                rot: [Math.PI / 2 - 0.15, 0, 0],
            });
            for (const side of [-1, 1]) {
                b.box(0.09, 0.38, 0.03, WHITE, side * 0.1, 0.45, 0.225, {
                    rot: [-0.18, 0, side * 0.06],
                });
                for (let i = 0; i < 4; i++)
                    b.box(
                        0.094,
                        0.04,
                        0.034,
                        '#4a4358',
                        side * 0.1,
                        0.48 + i * 0.09,
                        0.243 - i * 0.017,
                        { rot: [-0.18, 0, side * 0.06] },
                    );
            }
        }),
        head: make((b) => drawHead(b, R, skin)),
        hair: make((b) => {
            const id = newId();
            for (const [x, y, z, r] of [
                [-0.12, 0.42, 0.1, 0.1],
                [0.03, 0.44, 0.11, 0.1],
                [0.15, 0.4, 0.08, 0.1],
                [-0.24, 0.3, 0, 0.1],
                [0.24, 0.3, 0, 0.1],
                [0, 0.44, -0.08, 0.16],
                [-0.16, 0.25, -0.16, 0.13],
                [0.16, 0.25, -0.16, 0.13],
                [0, 0.2, -0.2, 0.14],
                [0.05, 0.2, -0.34, 0.11],
            ])
                b.blob(r, GREY, x, y, z, { facets: 2, id });
        }),
        faces: faces<Moods['bay']>(R, {
            calm: { eyes: 'smile', mouth: 'smile', brows: 0.15, brow: GREY },
            confused: {
                eyes: 'squint',
                mouth: 'flat',
                brows: -0.35,
                brow: GREY,
                glasses: true,
            },
            laugh: { eyes: 'smile', mouth: 'open', brows: 0.2, brow: GREY },
        }),
        leg: leg('#54405f', '#f5d25a', 0.4, { r: 0.115 }),
        limb: limb(PURPLE, skin, 0.064),
        held: make((b) => {
            b.cyl(0.09, 0.09, 0.15, '#f0a02e', 0, 0, 0, { sides: 14 });
            b.cyl(0.1, 0.1, 0.05, '#fbe9cf', 0, 0.15, 0, { sides: 14 });
            b.box(0.09, 0.07, 0.02, WHITE, 0, 0.04, 0.085);
        }),
    };
}

const FUR = '#b5493f';
const CREAM = '#f7c9a0';
function buildPip(): Body {
    const R = 0.24;
    return {
        hip: 0.13,
        neck: 0.43,
        arm: 0.42,
        hips: 0.1,
        shoulders: 0.16,
        eyes: 0.2,
        torso: make((b) => {
            const id = b.add(ball(0.19, 18), FUR, {
                pos: [0, 0.3, 0],
                scale: [1, 1.15, 0.9],
            });
            b.add(ball(0.13, 14), CREAM, {
                pos: [0, 0.29, 0.075],
                scale: [1, 1.15, 0.85],
                id,
            });
            // A bag made of a nutshell
            b.add(ball(0.13, 14), '#a8743f', {
                pos: [0, 0.34, -0.2],
                scale: [1.1, 1.05, 0.8],
            });
            b.cyl(0.12, 0.145, 0.05, '#7f5229', 0, 0.42, -0.2, { sides: 14 });
            for (const side of [-1, 1])
                b.box(0.035, 0.22, 0.03, '#7f5229', side * 0.1, 0.32, 0.13, {
                    rot: [-0.35, 0, side * 0.1],
                });
        }),
        head: make((b) => {
            const id = b.add(ball(R, 22), FUR, {
                pos: [0, 0.2, 0],
                scale: [1.06, 0.95, 0.95],
            });
            b.add(ball(0.12, 14), CREAM, {
                pos: [0, 0.11, 0.135],
                scale: [1.2, 0.75, 0.85],
                id,
            });
            b.add(ball(0.03, 10), '#7d2f3a', { pos: [0, 0.155, 0.242] });
            b.box(0.05, 0.05, 0.02, WHITE, 0, 0.025, 0.225);
            for (const side of [-1, 1]) {
                b.add(new ConeGeometry(0.075, 0.2, 10), FUR, {
                    pos: [side * 0.155, 0.46, -0.02],
                    rot: [0, 0, side * -0.25],
                    scale: [1, 1, 0.6],
                });
                b.add(new ConeGeometry(0.04, 0.13, 8), CREAM, {
                    pos: [side * 0.152, 0.45, 0.025],
                    rot: [0.12, 0, side * -0.25],
                    scale: [1, 1, 0.5],
                });
                for (const dy of [-0.02, 0.025])
                    b.box(
                        0.14,
                        0.008,
                        0.008,
                        INK,
                        side * 0.25,
                        0.11 + dy,
                        0.15,
                        {
                            rot: [0, side * -0.3, side * dy * 6],
                        },
                    );
            }
        }),
        faces: faces<Moods['pip']>(R, {
            smirk: {
                eyes: 'dot',
                mouth: 'smile',
                brows: -0.1,
                brow: '#7d2f3a',
            },
            panic: {
                eyes: 'wide',
                mouth: 'gasp',
                brows: 0.6,
                brow: '#7d2f3a',
                sweat: true,
            },
            sad: { eyes: 'dot', mouth: 'frown', brows: 0.6, brow: '#7d2f3a' },
        }),
        leg: make((b) => {
            b.add(ball(0.085, 12), FUR, {
                pos: [0, -0.02, 0],
                scale: [1, 1.1, 1.2],
            });
            b.add(ball(0.07, 12), CREAM, {
                pos: [0, -0.095, 0.06],
                scale: [0.9, 0.5, 1.6],
            });
        }),
        limb: make((b) => {
            b.add(new CapsuleGeometry(0.042, 0.1, 4, 8), FUR, {
                pos: [0, -0.07, 0],
            });
            b.add(ball(0.045, 10), CREAM, { pos: [0, -0.15, 0.01] });
        }),
        tail: {
            y: 0.2,
            z: -0.16,
            shape: make((b) => {
                const id = newId();
                for (const [y, z, r, color] of [
                    [0.05, -0.1, 0.13, FUR],
                    [0.18, -0.24, 0.19, FUR],
                    [0.4, -0.31, 0.23, FUR],
                    [0.62, -0.28, 0.23, FUR],
                    [0.8, -0.17, 0.19, '#c9614c'],
                    [0.9, -0.04, 0.14, CREAM],
                ] as const)
                    b.add(ball(r, 14), color, {
                        pos: [0, y, z],
                        scale: [0.82, 1, 1],
                        id: color === CREAM ? undefined : id,
                    });
            }),
        },
    };
}

const NAVY = '#4f6ea3';
export function buildGoose({ hat = true }: { hat?: boolean } = {}): Body {
    const R = 0.15;
    return {
        hip: 0.24,
        neck: 0.9,
        lean: 0.17,
        arm: 0.48,
        hips: 0.1,
        shoulders: 0.2,
        eyes: 0.2,
        torso: make((b) => {
            const id = newId();
            b.add(ball(0.27, 20), WHITE, {
                pos: [0, 0.42, -0.04],
                scale: [0.9, 0.86, 1.25],
                id,
            });
            for (const [y, z, r] of [
                [0.56, 0.16, 0.14],
                [0.68, 0.19, 0.105],
                [0.8, 0.19, 0.088],
                [0.92, 0.18, 0.085],
            ])
                b.add(ball(r, 14), WHITE, { pos: [0, y, z], id });
            for (const side of [-1, 0, 1])
                b.add(new ConeGeometry(0.07, 0.24, 8), WHITE, {
                    pos: [side * 0.07, 0.54, -0.42],
                    rot: [-1.05, 0, side * -0.25],
                });
            if (!hat) return;
            // His cape, his ribbon, and the key
            b.add(
                new SphereGeometry(
                    0.3,
                    18,
                    9,
                    0,
                    Math.PI * 2,
                    0,
                    Math.PI * 0.42,
                ),
                NAVY,
                { pos: [0, 0.42, -0.03], scale: [0.98, 0.98, 1.2] },
            );
            b.add(new TorusGeometry(0.255, 0.018, 6, 26), '#f0b93f', {
                pos: [0, 0.49, -0.03],
                rot: [Math.PI / 2, 0, 0],
                scale: [1.05, 1.25, 1],
            });
            b.add(new TorusGeometry(0.115, 0.03, 6, 16), '#c9385a', {
                pos: [0, 0.67, 0.18],
                rot: [Math.PI / 2 - 0.1, 0, 0],
            });
        }),
        head: make((b) => {
            b.add(ball(R, 18), WHITE, { pos: [0, 0.14, 0.02] });
            b.add(new ConeGeometry(0.07, 0.24, 10), '#f08a2e', {
                pos: [0, 0.11, 0.25],
                rot: [Math.PI / 2, 0, 0],
                scale: [1.1, 1, 0.65],
            });
        }),
        hair: hat
            ? make((b) => {
                  b.cyl(0.155, 0.15, 0.07, '#35507f', 0, 0.22, 0, {
                      sides: 18,
                      rot: [-0.15, 0, 0],
                  });
                  b.cyl(0.21, 0.16, 0.1, NAVY, 0, 0.29, -0.01, {
                      sides: 18,
                      rot: [-0.15, 0, 0],
                  });
                  b.cyl(0.1, 0.13, 0.02, '#35507f', 0, 0.215, 0.14, {
                      sides: 14,
                      rot: [0.15, 0, 0],
                  });
                  b.add(ball(0.035, 10), '#f0b93f', { pos: [0, 0.325, 0.175] });
              })
            : undefined,
        faces: Object.fromEntries(
            (
                [
                    ['proud', 'smile', -0.1],
                    ['wary', 'dot', -0.5],
                    ['shy', 'down', 0.4],
                ] as const
            ).map(([mood, eyes, tilt]) => [
                mood,
                make((b) => {
                    for (const side of [-1, 1]) {
                        const [x, y, z] = [side * 0.085, 0.17, 0.135];
                        if (eyes === 'dot')
                            b.add(ball(0.026, 10), INK, {
                                pos: [x, y, z],
                                scale: [0.8, 1.2, 0.6],
                            });
                        else
                            b.add(arc(0.028, 0.011), INK, {
                                pos: [x, y, z + 0.006],
                                rot: [
                                    0,
                                    side * 0.5,
                                    eyes === 'down' ? Math.PI : 0,
                                ],
                            });
                        b.box(
                            0.07,
                            0.018,
                            0.02,
                            '#8a7f99',
                            x,
                            0.215,
                            z - 0.01,
                            {
                                rot: [0, side * 0.5, side * -tilt],
                            },
                        );
                    }
                }),
            ]),
        ) as Record<Moods['colonel'], BufferGeometry>,
        leg: make((b) => {
            b.cyl(0.024, 0.024, 0.2, '#f08a2e', 0, -0.22, 0, { sides: 7 });
            b.box(0.13, 0.025, 0.18, '#f08a2e', 0, -0.24, 0.05);
        }),
        limb: make((b) => {
            b.add(ball(0.16, 14), '#f1e6ee', {
                pos: [0, -0.05, -0.12],
                scale: [0.35, 0.75, 1.35],
            });
        }),
    };
}
export const buildKey = () =>
    make((b) => {
        b.add(new TorusGeometry(0.05, 0.018, 6, 14), '#f0b93f', {
            pos: [0, 0, 0],
        });
        b.box(0.03, 0.15, 0.025, '#f0b93f', 0, -0.2, 0);
        b.box(0.07, 0.025, 0.025, '#f0b93f', 0.025, -0.2, 0);
        b.box(0.055, 0.025, 0.025, '#f0b93f', 0.02, -0.15, 0);
    });

export const BODIES: Record<FolkId, () => Body> = {
    lam: buildLam,
    duy: buildDuy,
    bay: buildBay,
    pip: buildPip,
    colonel: buildGoose,
};
