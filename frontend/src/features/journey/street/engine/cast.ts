/** Nam, Ms. Hoa and Mr. Tu in the parts that move, looking towards +z, after their portraits. */
import {
    CapsuleGeometry,
    Euler,
    ExtrudeGeometry,
    Quaternion,
    Shape,
    SphereGeometry,
    TorusGeometry,
    Vector3,
    type BufferGeometry,
} from 'three';
import { newId, type Batch } from '@/features/town/engine/batch';
import { ball, BLUSH, INK, make, WHITE } from './models';

/** What their faces do: the names of their portraits. */
export type Moods = {
    nam: 'calm' | 'cross' | 'nervous';
    hoa: 'chatty' | 'wary' | 'surprised';
    tu: 'sleepy' | 'proud' | 'shy';
};
/** Heights of the joints. */
type Joints = { hip: number; neck: number; arm: number };
export type Body = {
    torso: BufferGeometry;
    head: BufferGeometry;
    /** Dark things on the head. They do not shine by themselves, or they would look grey. */
    hair?: BufferGeometry;
    faces: Record<string, BufferGeometry>;
    leg: BufferGeometry;
    /** One that swings, or both for each mood. */
    arm?: BufferGeometry;
    arms?: Record<string, BufferGeometry>;
};

const TEAL = '#1d9a90';
const DARK = '#544c5c';
const SKIN = '#f3c19d';
const HAIR = '#2b1c26';
const BAG = '#ffd21f';

export const NAM: Joints = { hip: 0.56, neck: 1.02, arm: 0.95 };

export function buildNam() {
    /** Brows, eyes and a mouth: what changes when he is asked too much. */
    const face = (mood: Moods['nam']) =>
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
    };
}

/* Ms. Hoa and Mr. Tu hold something all the time, so their arms belong to the mood. */

type Spot3 = readonly [x: number, y: number, z: number];
/** A round limb from one spot to another. */
function limb(
    b: Batch,
    from: Spot3,
    to: Spot3,
    r: number,
    color: string,
    id?: number,
) {
    const [a, c] = [new Vector3(...from), new Vector3(...to)];
    const way = c.clone().sub(a);
    const { x, y, z } = new Euler().setFromQuaternion(
        new Quaternion().setFromUnitVectors(
            new Vector3(0, 1, 0),
            way.clone().normalize(),
        ),
    );
    const middle = a.add(c).divideScalar(2);
    b.add(new CapsuleGeometry(r, way.length(), 4, 10), color, {
        pos: [middle.x, middle.y, middle.z],
        rot: [x, y, z],
        id,
    });
}
/** A bare arm in a short sleeve. */
function arm(
    b: Batch,
    [shoulder, elbow, hand]: readonly [Spot3, Spot3, Spot3],
    skin: string,
    sleeve: string,
    r: number,
) {
    const id = newId();
    limb(b, shoulder, elbow, r, skin, id);
    limb(b, elbow, hand, r * 0.92, skin, id);
    b.add(ball(r * 1.15, 10), skin, { pos: [...hand], id });
    const half = shoulder.map(
        (v, i) => v + (elbow[i] - v) * 0.5,
    ) as unknown as Spot3;
    limb(b, shoulder, half, r * 1.42, sleeve);
}
/** On a round head at `y` 0.2, how far in front something lies. */
const front = (r: number, x: number, y: number) =>
    Math.sqrt(r * r - x * x - (y - 0.2) ** 2) + 0.002;
const arc = (r: number, tube = 0.011) =>
    new TorusGeometry(r, tube, 5, 12, Math.PI);

export const HOA: Joints = { hip: 0.42, neck: 0.9, arm: 0.84 };
export function buildHoa() {
    const SKIN = '#ffc9a3';
    const HAIR = '#4a2a42';
    const RED = '#d42a5e';
    const PETAL = '#ffeccb';
    const R = 0.25;
    /** A flower printed on round cloth, so it gets no line of its own. */
    const flower = (
        b: Batch,
        id: number,
        turn: number,
        y: number,
        r: number,
        size = 0.032,
    ) => {
        const at = (side: number, up: number): [number, number, number] => [
            Math.sin(turn) * r + Math.cos(turn) * side,
            y + up,
            Math.cos(turn) * r - Math.sin(turn) * side,
        ];
        const scale: [number, number, number] = [1, 1, 0.3];
        for (let i = 0; i < 5; i++) {
            const a = (i / 5) * Math.PI * 2;
            b.add(ball(size, 8), PETAL, {
                pos: at(Math.sin(a) * size * 1.2, Math.cos(a) * size * 1.2),
                rot: [0, turn, 0],
                scale,
                id,
            });
        }
        b.add(ball(size * 0.7, 8), '#f5a623', {
            pos: at(0, 0),
            rot: [0, turn, 0],
            scale: [1, 1, 0.75],
            id,
        });
    };
    const fan = (b: Batch, x: number, y: number, z: number, tilt: number) => {
        const open = Math.PI * 0.82;
        const sector = (from: number, to: number) => {
            const shape = new Shape();
            const a0 = Math.PI / 2 - open / 2;
            shape.absarc(0, 0, to, a0, a0 + open, false);
            shape.absarc(0, 0, from, a0 + open, a0, true);
            return new ExtrudeGeometry(shape, {
                depth: 0.012,
                bevelEnabled: false,
                curveSegments: 14,
            });
        };
        const place = (
            px: number,
            py: number,
            pz = 0,
        ): [number, number, number] => [
            x + px,
            y + py * Math.cos(tilt) - pz * Math.sin(tilt),
            z + py * Math.sin(tilt) + pz * Math.cos(tilt),
        ];
        const rot: [number, number, number] = [tilt, 0, 0];
        b.add(sector(0.085, 0.27), '#fff3da', { pos: [x, y, z], rot });
        b.add(sector(0.012, 0.085), '#a8622f', { pos: [x, y, z], rot });
        const id = newId();
        for (let i = 0; i < 5; i++) {
            const a = (i / 5) * Math.PI * 2;
            b.add(ball(0.024, 8), '#f0568c', {
                pos: place(
                    Math.sin(a) * 0.03,
                    0.185 + Math.cos(a) * 0.03,
                    0.014,
                ),
                rot,
                scale: [1, 1, 0.3],
                id,
            });
        }
        b.add(ball(0.015, 8), '#ffd23e', {
            pos: place(0, 0.185, 0.02),
            scale: [1, 1, 0.5],
            id,
        });
        for (const side of [-1, 1])
            b.add(ball(0.022, 8), '#4f9a63', {
                pos: place(side * 0.085, 0.16, 0.014),
                rot: [tilt, 0, side * 0.9],
                scale: [1.5, 0.7, 0.3],
                id,
            });
    };
    const arms = (mood: Moods['hoa']) =>
        make((b) => {
            const high = mood === 'wary' ? 0.23 : 0;
            const hold = (side: number) =>
                arm(
                    b,
                    [
                        [side * 0.21, 0.82, 0],
                        [side * 0.31, 0.62 + high * 0.4, 0.1],
                        [side * 0.05, 0.66 + high, 0.3],
                    ],
                    SKIN,
                    RED,
                    0.052,
                );
            hold(-1);
            if (mood === 'chatty')
                arm(
                    b,
                    [
                        [0.21, 0.82, 0],
                        [0.36, 0.66, 0.08],
                        [0.44, 0.88, 0.2],
                    ],
                    SKIN,
                    RED,
                    0.052,
                );
            else hold(1);
            // A bangle of jade
            b.add(new TorusGeometry(0.058, 0.014, 6, 16), '#6f8a80', {
                pos: [-0.13, 0.648 + high * 0.8, 0.24],
                rot: [0, -0.9, 0],
            });
            fan(b, 0, 0.66 + high, 0.37, mood === 'wary' ? -0.12 : -0.3);
        });
    const face = (mood: Moods['hoa']) =>
        make((b) => {
            for (const side of [-1, 1]) {
                const x = side * 0.095;
                const z = front(R, x, 0.2);
                if (mood === 'chatty')
                    b.add(arc(0.032), INK, { pos: [x, 0.19, z + 0.004] });
                if (mood === 'wary') {
                    b.add(ball(0.04, 12), WHITE, {
                        pos: [x, 0.195, z - 0.008],
                        scale: [1.1, 0.62, 0.45],
                    });
                    // Out of the corner of her eye
                    b.add(ball(0.022, 10), INK, {
                        pos: [x + 0.018, 0.195, z + 0.01],
                        scale: [0.85, 1, 0.5],
                    });
                }
                if (mood === 'surprised') {
                    b.add(ball(0.042, 12), WHITE, {
                        pos: [x, 0.2, z - 0.006],
                        scale: [0.85, 1.25, 0.45],
                    });
                    b.add(ball(0.014, 8), INK, { pos: [x, 0.2, z + 0.014] });
                }
                const brow = { chatty: 0.1, wary: -0.5, surprised: 0.25 }[mood];
                const y = { chatty: 0.3, wary: 0.266, surprised: 0.318 }[mood];
                b.box(0.08, 0.018, 0.02, HAIR, x, y, front(R, x, y), {
                    rot: [0, side * 0.35, side * -brow],
                });
            }
            if (mood === 'chatty') {
                const id = newId();
                b.add(ball(0.05, 12), '#a3283c', {
                    pos: [0, 0.088, front(R, 0, 0.088) - 0.012],
                    scale: [1.05, 0.75, 0.45],
                    id,
                });
                b.add(ball(0.026, 8), '#f2798a', {
                    pos: [0, 0.07, front(R, 0, 0.07)],
                    scale: [1.1, 0.55, 0.5],
                    id,
                });
            }
            if (mood === 'wary')
                b.box(0.06, 0.016, 0.02, INK, 0, 0.082, front(R, 0, 0.082));
            if (mood === 'surprised')
                b.add(ball(0.03, 10), '#a3283c', {
                    pos: [0, 0.08, front(R, 0, 0.08) - 0.004],
                    scale: [0.85, 1.25, 0.45],
                });
        });
    return {
        torso: make((b) => {
            const cloth = newId();
            b.cyl(0.17, 0.285, 0.46, RED, 0, 0.42, 0, { sides: 18, id: cloth });
            b.add(ball(0.17, 14), RED, {
                pos: [0, 0.86, 0],
                scale: [1.15, 0.45, 0.9],
                id: cloth,
            });
            // Collar, the line where it closes, and buttons
            for (const side of [-1, 1])
                b.box(0.11, 0.05, 0.03, '#b81f4d', side * 0.055, 0.87, 0.14, {
                    rot: [-0.5, side * 0.3, side * 0.5],
                });
            b.box(0.012, 0.42, 0.012, INK, 0.02, 0.43, 0.228, {
                rot: [-0.245, 0, 0],
            });
            for (const [turn, y] of [
                [-0.55, 0.5],
                [0.6, 0.56],
                [1.5, 0.48],
                [-1.5, 0.6],
                [2.5, 0.55],
                [-2.5, 0.48],
                [3.14, 0.7],
                [0.95, 0.74],
            ])
                flower(b, cloth, turn, y, 0.285 - (y - 0.42) * 0.25);
        }),
        head: make((b) => {
            const skin = newId();
            b.add(ball(R, 22), SKIN, { pos: [0, 0.2, 0], id: skin });
            b.add(ball(0.027, 8), '#f4ab86', {
                pos: [0, 0.145, front(R, 0, 0.145)],
                id: skin,
            });
            for (const side of [-1, 1]) {
                b.add(ball(0.045, 10), SKIN, {
                    pos: [side * 0.245, 0.15, 0.03],
                    id: skin,
                });
                b.add(ball(0.03, 10), '#8fa39b', {
                    pos: [side * 0.262, 0.085, 0.04],
                });
                b.add(ball(0.04, 10), BLUSH, {
                    pos: [side * 0.16, 0.12, front(R, 0.16, 0.12) - 0.008],
                    scale: [1, 0.6, 0.4],
                    id: skin,
                });
                b.add(new TorusGeometry(0.072, 0.0085, 5, 20), '#7d3a3f', {
                    pos: [side * 0.095, 0.195, front(R, 0.095, 0.2) + 0.022],
                    rot: [0, side * 0.32, 0],
                });
            }
            b.box(0.05, 0.012, 0.012, '#7d3a3f', 0, 0.2, R + 0.02);
        }),
        hair: make((b) => {
            const hair = newId();
            for (const [x, y, z, r] of [
                // Over the forehead, parted at one side
                [-0.13, 0.4, 0.14, 0.1],
                [0.02, 0.43, 0.15, 0.1],
                [0.15, 0.4, 0.12, 0.1],
                // Round the face
                [-0.26, 0.34, 0.03, 0.12],
                [0.26, 0.34, 0.03, 0.12],
                [-0.3, 0.2, -0.06, 0.12],
                [0.3, 0.2, -0.06, 0.12],
                [-0.25, 0.07, -0.1, 0.11],
                [0.25, 0.07, -0.1, 0.11],
                // On top and behind
                [-0.1, 0.48, 0, 0.14],
                [0.11, 0.48, 0, 0.14],
                [-0.18, 0.38, -0.15, 0.14],
                [0.18, 0.38, -0.15, 0.14],
                [0, 0.42, -0.17, 0.15],
                [-0.13, 0.2, -0.21, 0.14],
                [0.13, 0.2, -0.21, 0.14],
                [-0.1, 0.05, -0.19, 0.12],
                [0.1, 0.05, -0.19, 0.12],
            ])
                b.blob(r, HAIR, x, y, z, { facets: 2, id: hair });
        }),
        faces: {
            chatty: face('chatty'),
            wary: face('wary'),
            surprised: face('surprised'),
        },
        arms: {
            chatty: arms('chatty'),
            wary: arms('wary'),
            surprised: arms('surprised'),
        },
        leg: make((b) => {
            const cloth = newId();
            b.cyl(0.125, 0.135, 0.28, RED, 0, -0.24, 0, {
                sides: 14,
                id: cloth,
            });
            flower(b, cloth, 0.5, -0.12, 0.13, 0.028);
            flower(b, cloth, -1.6, -0.06, 0.13, 0.028);
            b.cyl(0.055, 0.055, 0.14, SKIN, 0, -0.36, 0, { sides: 10 });
            slipper(b, '#d9b6e0', SKIN, HOA.hip);
        }),
    };
}

/** An open shoe with the toes out. */
function slipper(b: Batch, color: string, skin: string, hip: number) {
    b.box(0.15, 0.035, 0.27, color, 0, 0.005 - hip, 0.045);
    b.add(ball(0.066, 12), skin, {
        pos: [0, 0.06 - hip, 0.07],
        scale: [0.95, 0.6, 1.6],
    });
    b.add(ball(0.078, 12), color, {
        pos: [0, 0.062 - hip, 0.055],
        scale: [1, 0.75, 0.75],
    });
}

export const TU: Joints = { hip: 0.5, neck: 1, arm: 0.94 };
export function buildTu() {
    const SKIN = '#f7bd94';
    const SHIRT = '#a9bfee';
    const NAVY = '#33369a';
    const GREY = '#b9b2bd';
    const GOLD = '#ffc933';
    const R = 0.26;
    const arms = (mood: Moods['tu']) =>
        make((b) => {
            const bend = (
                side: number,
                elbow: Spot3,
                hand: Spot3,
            ): readonly [Spot3, Spot3, Spot3] => [
                [side * 0.25, 0.9, 0],
                elbow,
                hand,
            ];
            // Always a glass of tea in this one
            arm(
                b,
                bend(-1, [-0.39, 0.7, 0.1], [-0.17, 0.75, 0.33]),
                SKIN,
                SHIRT,
                0.066,
            );
            const other = {
                // Behind the back, on the hip, and at the back of the head
                sleepy: bend(1, [0.36, 0.68, -0.05], [0.24, 0.55, -0.2]),
                proud: bend(1, [0.48, 0.72, -0.02], [0.3, 0.56, 0.08]),
                shy: bend(1, [0.47, 1.02, 0.02], [0.27, 1.3, -0.02]),
            }[mood];
            arm(b, other, SKIN, SHIRT, 0.066);
            const [, elbow, hand] = other;
            b.add(ball(0.075, 12), '#2f2c48', {
                pos: [
                    hand[0] + (elbow[0] - hand[0]) * 0.3,
                    hand[1] + (elbow[1] - hand[1]) * 0.3,
                    hand[2] + (elbow[2] - hand[2]) * 0.3,
                ],
                scale: [1, 0.6, 1],
            });
            b.cyl(0.05, 0.043, 0.09, '#e08a1e', -0.13, 0.715, 0.39);
            b.cyl(0.054, 0.05, 0.06, '#eef6fa', -0.13, 0.805, 0.39);
            // A badge on the sleeve
            b.add(ball(0.035, 10), GOLD, {
                pos: [-0.385, 0.83, 0.07],
                scale: [0.5, 1, 0.9],
            });
        });
    const face = (mood: Moods['tu']) =>
        make((b) => {
            for (const side of [-1, 1]) {
                const x = side * 0.1;
                const z = front(R, x, 0.21);
                if (mood === 'proud')
                    b.add(ball(0.028, 10), INK, {
                        pos: [x, 0.205, z],
                        scale: [0.85, 1.35, 0.5],
                    });
                else
                    b.add(arc(0.034, 0.012), INK, {
                        pos: [x, mood === 'shy' ? 0.195 : 0.215, z + 0.004],
                        rot: [0, 0, mood === 'shy' ? 0 : Math.PI],
                    });
                const tilt = { sleepy: 0.15, proud: -0.5, shy: 0.45 }[mood];
                const y = { sleepy: 0.285, proud: 0.262, shy: 0.285 }[mood];
                b.box(0.105, 0.034, 0.03, GREY, x, y, front(R, x, y) - 0.006, {
                    rot: [0, side * 0.35, side * -tilt],
                });
                if (mood === 'shy')
                    b.add(ball(0.05, 10), '#f08a7c', {
                        pos: [side * 0.17, 0.13, front(R, 0.17, 0.13) - 0.008],
                        scale: [1, 0.6, 0.4],
                    });
            }
            if (mood === 'shy')
                b.add(ball(0.036, 10), '#a3283c', {
                    pos: [0, 0.048, front(R, 0, 0.048) + 0.008],
                    scale: [1, 0.85, 0.5],
                });
        });
    return {
        torso: make((b) => {
            const shirt = newId();
            b.cyl(0.215, 0.285, 0.36, SHIRT, 0, 0.58, 0, {
                sides: 18,
                id: shirt,
            });
            // Good dinners
            b.add(ball(0.27, 18), SHIRT, {
                pos: [0, 0.67, 0.045],
                scale: [1.03, 0.72, 1],
                id: shirt,
            });
            b.add(ball(0.2, 14), SHIRT, {
                pos: [0, 0.93, 0],
                scale: [1.25, 0.42, 0.9],
                id: shirt,
            });
            b.cyl(0.288, 0.288, 0.06, INK, 0, 0.53, 0, { sides: 18 });
            b.box(0.1, 0.075, 0.03, '#d9d3dd', 0.03, 0.522, 0.283);
            b.cyl(0.278, 0.265, 0.1, NAVY, 0, 0.44, 0, { sides: 18 });
            b.box(0.012, 0.3, 0.012, INK, 0, 0.6, 0.312);
            for (const side of [-1, 1]) {
                b.box(0.12, 0.05, 0.03, '#c3d3f7', side * 0.06, 0.94, 0.165, {
                    rot: [-0.5, side * 0.3, side * 0.5],
                });
                b.box(0.11, 0.035, 0.02, '#8ea6dc', side * 0.13, 0.78, 0.262, {
                    rot: [-0.25, side * 0.4, 0],
                });
                // Gold on his shoulders
                b.box(0.13, 0.03, 0.12, '#33304f', side * 0.2, 0.99, 0, {
                    rot: [0, 0, side * -0.35],
                });
                b.box(0.025, 0.012, 0.08, GOLD, side * 0.2, 1.02, 0, {
                    rot: [0, 0, side * -0.35],
                });
            }
            // His torch, yellow, on the belt
            b.cyl(0.035, 0.03, 0.15, GOLD, -0.2, 0.4, 0.23, { sides: 10 });
            b.cyl(0.05, 0.04, 0.05, '#33304f', -0.2, 0.55, 0.23, { sides: 10 });
            b.cyl(0.04, 0.04, 0.012, '#fff3c4', -0.2, 0.6, 0.23, { sides: 10 });
        }),
        head: make((b) => {
            const skin = newId();
            b.add(ball(R, 22), SKIN, { pos: [0, 0.2, 0], id: skin });
            b.add(ball(0.036, 10), '#ee9f78', {
                pos: [0, 0.16, front(R, 0, 0.16) + 0.006],
                id: skin,
            });
            const grey = newId();
            for (const side of [-1, 1]) {
                b.add(ball(0.055, 10), SKIN, {
                    pos: [side * 0.255, 0.16, 0.01],
                    id: skin,
                });
                b.add(ball(0.038, 10), BLUSH, {
                    pos: [side * 0.185, 0.12, front(R, 0.185, 0.12) - 0.01],
                    scale: [1, 0.6, 0.4],
                    id: skin,
                });
                // The moustache
                b.add(ball(0.056, 12), GREY, {
                    pos: [side * 0.052, 0.102, front(R, 0.052, 0.102) + 0.004],
                    rot: [0, side * 0.25, side * -0.35],
                    scale: [1.65, 0.78, 0.65],
                    id: grey,
                });
                b.blob(0.075, GREY, side * 0.235, 0.25, -0.06, {
                    facets: 1,
                    id: grey,
                });
                b.blob(0.085, GREY, side * 0.19, 0.15, -0.16, {
                    facets: 1,
                    id: grey,
                });
            }
            b.blob(0.11, GREY, 0, 0.14, -0.2, { facets: 1, id: grey });
        }),
        hair: make((b) => {
            // A cap that sits back, so you see his face from above
            const rot: [number, number, number] = [-0.24, 0, 0];
            b.cyl(0.262, 0.262, 0.07, '#33365a', 0, 0.305, -0.035, {
                sides: 22,
                rot,
            });
            b.cyl(0.285, 0.26, 0.13, '#565b8c', 0, 0.375, -0.06, {
                sides: 22,
                rot,
            });
            b.add(
                new SphereGeometry(0.2, 18, 8, 0, Math.PI, 0, Math.PI / 2),
                '#33365a',
                {
                    pos: [0, 0.345, 0.15],
                    rot: [0.06, 0, 0],
                    scale: [1.05, 0.16, 0.85],
                },
            );
            b.add(ball(0.05, 12), GOLD, {
                pos: [0, 0.462, 0.2],
                rot,
                scale: [0.85, 1.05, 0.4],
            });
        }),
        faces: {
            sleepy: face('sleepy'),
            proud: face('proud'),
            shy: face('shy'),
        },
        arms: {
            sleepy: arms('sleepy'),
            proud: arms('proud'),
            shy: arms('shy'),
        },
        leg: make((b) => {
            b.cyl(0.13, 0.115, 0.4, NAVY, 0, -0.4, 0, { sides: 14 });
            slipper(b, '#f4e6c4', SKIN, TU.hip);
        }),
    };
}
