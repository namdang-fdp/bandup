/** Ordinary things as somebody sees them who is as small as a finger. */
import { BoxGeometry, Matrix4, TorusGeometry } from 'three';
import { newId, type Batch } from '@/features/town/engine/batch';
import type { Placed } from '@/features/town/kit';
import { own } from '../../../street/data/parts';
import { ball } from '../../../street/engine/models';
import { DARK_WOOD, WOOD } from './parts';

type Own = Extract<Placed, { piece: 'own' }>;
/** The same thing, `s` times as big, at another place. */
export const big = (placed: Placed, s: number, at: Placed['at']): Placed => {
    const { options, turn, seed } = placed as Own;
    return {
        piece: 'own',
        at,
        turn,
        seed,
        options: {
            draw(world) {
                const { stack } = world.inked;
                stack.push(
                    stack
                        .at(-1)!
                        .clone()
                        .multiply(new Matrix4().makeScale(s, s, s)),
                );
                options.draw(world);
                stack.pop();
            },
            boxes: options.boxes?.map(
                ([x0, x1, z0, z1, h, y]) =>
                    [
                        x0 * s,
                        x1 * s,
                        z0 * s,
                        z1 * s,
                        h * s,
                        y && y * s,
                    ] as const,
            ),
            circles: options.circles?.map(
                ([x, z, r]) => [x * s, z * s, r * s] as const,
            ),
        },
    };
};

/** A big box of few triangles. */
const plain = (
    b: Batch,
    w: number,
    h: number,
    d: number,
    color: string,
    x: number,
    y: number,
    z: number,
    id = newId(),
) => b.add(new BoxGeometry(w, h, d), color, { pos: [x, y + h / 2, z], id });

const COVERS = [
    '#3f7fc4',
    '#b0447e',
    '#3a9a8c',
    '#d9843b',
    '#7a5bb5',
    '#c9514e',
];
/** Books that lie across `w` by `d` metres, one on the other, `h` high in all. */
export const books = (
    [x0, x1, z0, z1]: readonly [number, number, number, number],
    h: number,
    seed = 1,
): Placed => {
    const [w, d] = [x1 - x0, z1 - z0];
    return own(
        [(x0 + x1) / 2, (z0 + z1) / 2],
        {
            draw({ inked, random }) {
                const n = Math.max(1, Math.round(h / 0.75));
                const each = h / n;
                for (let i = 0; i < n; i++) {
                    const color = COVERS[(i * 2 + seed) % COVERS.length];
                    const cover = newId();
                    const y = i * each;
                    const k = i ? 1 - random(0, 0.06) : 1;
                    plain(inked, w * k, 0.07, d * k, color, 0, y, 0, cover);
                    plain(
                        inked,
                        w * k - 0.1,
                        each - 0.14,
                        d * k - 0.16,
                        '#fffaf0',
                        0.02,
                        y + 0.07,
                        0,
                    );
                    plain(
                        inked,
                        w * k,
                        0.07,
                        d * k,
                        color,
                        0,
                        y + each - 0.07,
                        0,
                        cover,
                    );
                }
            },
            boxes: [[-w / 2, w / 2, -d / 2, d / 2, h]],
        },
        seed,
    );
};
/** Pencils and matches, end to end: a low wall that hides nothing. */
export const sticks = (x0: number, x1: number, z: number): Placed =>
    own(
        [x0, z],
        {
            draw({ inked, random }) {
                let x = 0;
                for (let i = 0; x < x1 - x0 - 1; i++) {
                    const long = Math.min(random(3.4, 5), x1 - x0 - x);
                    const pencil = i % 3 !== 2;
                    const from = x;
                    const turn = {
                        rot: [0, 0, -Math.PI / 2] as const,
                        sides: 6,
                    };
                    // A cylinder stands on its bottom, whatever way it is turned.
                    const part = (
                        r0: number,
                        r1: number,
                        long: number,
                        color: string,
                        at: number,
                    ) =>
                        inked.cyl(
                            r1,
                            r0,
                            long,
                            color,
                            from + at + long / 2,
                            0.22 - long / 2,
                            0,
                            turn,
                        );
                    part(
                        0.2,
                        0.2,
                        long - 0.75,
                        pencil ? ['#f2c02e', '#4f9fd0'][i % 2] : '#e8c890',
                        0,
                    );
                    if (pencil) {
                        part(0.2, 0.05, 0.45, '#f0d9b0', long - 0.75);
                        part(0.05, 0.01, 0.14, '#351d2d', long - 0.3);
                    } else part(0.24, 0.2, 0.5, '#d93f3a', long - 0.75);
                    x += long + 0.1;
                }
            },
            boxes: [[0, x1 - x0, -0.25, 0.25, 0.45]],
        },
        Math.round(x0),
    );
export const button = (
    b: Batch,
    x: number,
    z: number,
    r: number,
    color: string,
    y = 0,
) => {
    const id = newId();
    b.cyl(r, r, r * 0.22, color, x, y, z, { sides: 26, id });
    b.add(new TorusGeometry(r * 0.9, r * 0.12, 6, 26), color, {
        pos: [x, y + r * 0.22, z],
        rot: [Math.PI / 2, 0, 0],
        id,
    });
    for (const [a, c] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
    ])
        b.cyl(
            r * 0.12,
            r * 0.12,
            0.02,
            '#351d2d',
            x + a * r * 0.25,
            y + r * 0.215,
            z + c * r * 0.25,
            { sides: 10 },
        );
};
/** Thread on wood, as high as you. */
export const spool = (
    b: Batch,
    x: number,
    z: number,
    h: number,
    color: string,
    y = 0,
) => {
    const r = h * 0.36;
    b.cyl(r, r, h * 0.14, WOOD, x, y, z, { sides: 22 });
    b.cyl(r * 0.8, r * 0.8, h * 0.72, color, x, y + h * 0.14, z, { sides: 22 });
    for (let i = 1; i < 6; i++)
        b.add(new TorusGeometry(r * 0.81, 0.018 * h, 5, 22), color, {
            pos: [x, y + h * (0.14 + i * 0.12), z],
            rot: [Math.PI / 2 + 0.05, 0, 0],
        });
    b.cyl(r, r, h * 0.14, WOOD, x, y + h * 0.86, z, { sides: 22 });
};
/** A coin that leans or lies. */
export const coin = (b: Batch, x: number, z: number, r: number, y = 0) => {
    b.cyl(r, r, r * 0.16, '#f2b63a', x, y, z, { sides: 24 });
    b.cyl(r * 0.72, r * 0.72, 0.02, '#fbd96a', x, y + r * 0.16, z, {
        sides: 24,
    });
};
/** Straw in a ring. */
export const nest = (x: number, z: number, r = 1.35): Placed =>
    own(
        [x, z],
        {
            draw({ inked, random }) {
                inked.cyl(r * 0.85, r * 0.8, 0.06, '#e8c978', 0, 0, 0, {
                    sides: 20,
                });
                for (let i = 0; i < 46; i++) {
                    const a = (i / 46) * Math.PI * 2;
                    const far = r * random(0.82, 1.05);
                    inked.box(
                        random(0.7, 1.15),
                        0.07,
                        0.07,
                        ['#f0d27c', '#dcb455', '#f7e0a0'][i % 3],
                        Math.sin(a) * far,
                        random(0.02, 0.24),
                        Math.cos(a) * far,
                        {
                            rot: [
                                random(-0.25, 0.25),
                                a + random(-0.4, 0.4),
                                random(-0.2, 0.2),
                            ],
                        },
                    );
                }
            },
        },
        Math.round(x),
    );
/** Too high to look over: what a table leg and a pillar are from down here. */
export const trunk = (
    x: number,
    z: number,
    r: number,
    h: number,
    color = WOOD,
): Placed =>
    own([x, z], {
        draw({ inked }) {
            inked.cyl(r, r * 1.05, h, color, 0, 0, 0, { sides: 18 });
            inked.cyl(r * 1.35, r * 1.4, r * 0.7, DARK_WOOD, 0, 0, 0, {
                sides: 18,
            });
        },
        circles: [[0, 0, r * 1.4]],
    });
export { ball, plain };
