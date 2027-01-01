/** Duy's camp between the stream and the gorge, with the rope bridge to the hill. */
import { CylinderGeometry, TorusGeometry } from 'three';
import type { World } from '@/features/town/engine/world';
import type { Placed } from '@/features/town/kit';
import type { Group } from '../../../street/chapter';
import { drawn, ground, own } from '../../../street/data/parts';
import type { Area } from '../../../street/logic/spot';
import { edgeOf, floorOf, grow } from './land';
import {
    boulder,
    drawStump,
    lawn,
    patch,
    post,
    river,
    trail,
    WOOD,
    WOOD_DARK,
} from './parts';
import { leafy } from './plants';
import {
    ASHES,
    BRIDGE,
    CAMERA,
    CAMP,
    GORGE,
    HOOK,
    PIP_HOME,
    STREAM,
    TENT,
} from './spots';

function drawTent({ inked, glow }: World) {
    const roof = (r: number, long: number, z: number, color: string) =>
        inked.add(new CylinderGeometry(r, r, long, 3), color, {
            pos: [0, r * 0.5, z],
            // One edge up, and the two others on the ground
            rot: [-Math.PI / 2, 0, 0],
        });
    roof(1.5, 2.6, 0, '#ef8a3c');
    roof(1.56, 0.16, 1.24, '#f6b070');
    roof(1.56, 0.16, -1.24, '#f6b070');
    // Half open
    roof(0.95, 0.1, 1.31, '#5a3a52');
    glow.blob(0.1, '#ffd98a', 0, 0.9, 1.42, { facets: 1 });
    for (const side of [-1, 1])
        inked.cyl(0.03, 0.03, 0.3, WOOD_DARK, side * 1.6, 0, 1.3, {
            sides: 6,
            rot: [0, 0, side * -0.4],
        });
}
const tent: Placed = own([TENT.x, TENT.z], {
    draw: drawTent,
    boxes: [[-1.35, 1.35, -1.3, 1.25, 1.7]],
});

/** Grey ash in a ring of stones, and two logs to sit on. */
const fireplace: Placed = own([ASHES.x, ASHES.z], {
    draw({ inked, ticks, random }) {
        for (let i = 0; i < 10; i++) {
            const a = (i / 10) * Math.PI * 2;
            inked.blob(
                0.17,
                '#8f86a6',
                Math.sin(a) * 0.7,
                0.05,
                Math.cos(a) * 0.7,
                {
                    facets: 1,
                },
            );
        }
        inked.cyl(0.3, 0.6, 0.14, '#b9b2c6', 0, 0, 0, { sides: 12 });
        for (let i = 0; i < 4; i++)
            inked.cyl(0.05, 0.06, 0.7, '#3d2c38', 0, 0.02, 0, {
                sides: 6,
                rot: [Math.PI / 2 - 0.15, i * 0.8, 0],
            });
        for (let i = 0; i < 24; i++)
            ticks.box(
                0.05,
                0.004,
                0.05,
                '#8d869c',
                random(-1, 1),
                0.02,
                random(-1, 1),
            );
        for (const side of [-1, 1])
            inked.cyl(0.19, 0.19, 1.3, WOOD, side * 1.5, -0.46, 0.2, {
                sides: 9,
                rot: [Math.PI / 2, 0, 0],
            });
    },
    circles: [
        [0, 0, 0.72],
        ...[-1.5, 1.5].flatMap((x) =>
            [-0.2, 0.2, 0.6].map((z) => [x, z, 0.19] as const),
        ),
    ],
});

/** The two thick posts of the bridge on this side, and rails of rope. */
const posts: Placed = own([64.5, BRIDGE[3]], {
    draw({ inked }) {
        for (const side of [-1, 1]) {
            inked.cyl(0.14, 0.17, 1.5, WOOD_DARK, side * 1.05, 0, 0.1, {
                sides: 9,
            });
            inked.add(new TorusGeometry(0.17, 0.05, 6, 12), '#e0b878', {
                pos: [side * 1.05, 1.05, 0.1],
                rot: [Math.PI / 2, 0, 0],
            });
            inked.cyl(0.14, 0.17, 1.5, WOOD_DARK, side * 1.05, 0, -10.1, {
                sides: 9,
            });
        }
    },
    circles: [
        [-1.05, 0.1, 0.17],
        [1.05, 0.1, 0.17],
    ],
});
type Ink = Pick<World, 'inked'>;
/** What is left of it: a few planks that hang from the other side, and ropes with black ends. */
export function drawBroken({ inked }: Ink) {
    for (const side of [-1, 1]) {
        inked.tube(
            [
                [side * 0.95, 1, 0],
                [side * 0.9, 0.3, -0.5],
                [side * 0.95, -0.6, -0.7],
            ],
            0.045,
            '#e0b878',
        );
        inked.blob(0.08, '#2b2029', side * 0.95, -0.62, -0.7, { facets: 1 });
        inked.tube(
            [
                [side * 0.95, 1, -10.1],
                [side * 0.95, -0.4, -9.7],
                [side * 0.9, -2, -9.6],
            ],
            0.045,
            '#e0b878',
        );
    }
    for (let i = 0; i < 2; i++)
        inked.box(1.7, 0.09, 0.36, WOOD, 0, -0.1 - i * 0.2, -0.3 - i * 0.42, {
            rot: [0.5 + i * 0.3, 0, 0.08 - i * 0.2],
        });
    for (let i = 0; i < 6; i++)
        inked.box(1.7, 0.36, 0.09, WOOD, 0, -0.6 - i * 0.44, -9.75, {
            rot: [0.1, 0, (i % 2 ? 1 : -1) * 0.06],
        });
}
/** All of it, from here to the other side. */
export function drawBridge({ inked }: Ink, long = BRIDGE[3] - BRIDGE[2]) {
    const sag = (k: number) => -0.24 * Math.sin(k * Math.PI);
    const n = Math.round(long / 0.42);
    for (let i = 0; i < n; i++) {
        const k = (i + 0.5) / n;
        inked.box(
            1.8,
            0.08,
            0.34,
            i % 3 ? WOOD : '#d99a66',
            0,
            sag(k) - 0.08,
            -k * long,
        );
    }
    for (const side of [-1, 1]) {
        inked.tube(
            [0, 0.25, 0.5, 0.75, 1].map((k) => [
                side * 1.02,
                1.05 + sag(k) * 1.6,
                -k * long,
            ]),
            0.045,
            '#e0b878',
        );
        for (let i = 1; i < 8; i++)
            inked.cyl(
                0.02,
                0.02,
                1,
                '#e0b878',
                side * 1,
                sag(i / 8),
                (-i / 8) * long,
                { sides: 5 },
            );
    }
}
const bridgeAt = (draw: (world: World) => void): Placed =>
    drawn(draw, [64.5, BRIDGE[3]]);

/** The stump where Pip lives, with a round door that looks at the bridge. */
const home: Placed = own([PIP_HOME.x, PIP_HOME.z], {
    draw(world) {
        drawStump(world, 0.85, 1.3);
        const { inked, glow } = world;
        inked.cyl(0.36, 0.36, 0.1, '#7d5a3c', -0.35, 0.16, 0.82, {
            rot: [Math.PI / 2, 0, -0.35],
            sides: 18,
        });
        glow.cyl(0.14, 0.14, 0.04, '#ffd98a', -0.3, 0.9, 0.84, {
            rot: [Math.PI / 2, 0, -0.35],
            sides: 14,
        });
        inked.blob(0.4, '#79a96a', 0.3, 1.34, -0.1, {
            facets: 1,
            scale: [1.3, 0.35, 1],
        });
        for (const [x, z] of [
            [0.9, 0.7],
            [1.1, 0.4],
            [0.75, 0.95],
        ])
            inked.blob(0.1, '#a8743f', x, 0.08, z, { facets: 1 });
    },
    circles: [[0, 0, 0.98]],
});
/** A camera on three legs, and a flag on the tent that the wind has torn. */
const left: Placed[] = [
    own([CAMERA.x, CAMERA.z], {
        draw({ inked }) {
            for (const a of [0.3, 2.4, 4.5])
                inked.cyl(
                    0.02,
                    0.025,
                    1,
                    '#4a4358',
                    Math.sin(a) * 0.2,
                    0,
                    Math.cos(a) * 0.2,
                    {
                        sides: 6,
                        rot: [Math.cos(a) * -0.28, 0, Math.sin(a) * 0.28],
                    },
                );
            inked.box(0.34, 0.22, 0.2, '#4a4358', 0, 0.96, 0);
            inked.cyl(0.08, 0.09, 0.18, '#6f677f', 0, 1, -0.17, {
                rot: [Math.PI / 2, 0, 0],
            });
            inked.box(0.26, 0.15, 0.02, '#9fdcf5', 0, 1, 0.11);
        },
        circles: [[0, 0, 0.22]],
    }),
    drawn(
        ({ inked }) => {
            inked.cyl(0.03, 0.03, 1.4, WOOD_DARK, 0, 2, 0, { sides: 6 });
            inked.box(0.62, 0.34, 0.03, '#d9534f', 0.32, 2.95, 0);
            for (const [dx, h] of [
                [0.68, 0.16],
                [0.72, 0.08],
            ])
                inked.box(0.2, h, 0.03, '#d9534f', dx, 2.95 + h * 1.2, 0, {
                    rot: [0, 0, 0.3],
                });
        },
        [TENT.x, TENT.z - 0.6],
    ),
    post(HOOK.x, HOOK.z),
];

/** Nothing below but mist. */
export const gorge = ([x0, x1, z0, z1]: Area): Placed[] => [
    ground(x0, x1, z0, z1, { h: -5, color: '#5b5a8c', walkable: false }),
    drawn(
        ({ inked, random }) => {
            for (let x = x0; x < x1; x += 1.7)
                for (const [z, side] of [
                    [z1, -1],
                    [z0, 1],
                ])
                    inked.box(
                        1.8,
                        5,
                        0.6,
                        random() < 0.5 ? '#9a7f95' : '#85708f',
                        x,
                        -5.02,
                        z + side * random(0.1, 0.4),
                    );
            for (let i = 0; i < (x1 - x0) * 0.7; i++)
                inked.blob(
                    random(1, 1.9),
                    i % 2 ? '#c9c2e6' : '#b6aede',
                    random(x0, x1),
                    -4.5,
                    random(z0 + 1.5, z1 - 1.5),
                    { facets: 2, scale: [1.6, 0.5, 1] },
                );
        },
        [0, 0],
        4,
    ),
];

/** What lies to the north of the gorge, when nobody goes there. */
const beyond = (areas: readonly Area[]): Placed[] =>
    grow(areas, [44, 86, -64, -54], {
        bare: [[62.5, 66.5, -58, -54]],
        seed: 7,
    });

export const campGroups = ({
    bridge = 'broken',
    alone: base = false,
}: {
    /** `none`: the scene draws it, because it changes. */
    bridge?: 'broken' | 'whole' | 'none';
    /** Without the gate: with the floor of the forest, and with what lies around in the camp. */
    alone?: boolean;
} = {}): readonly Group[] => {
    const areas = bridge === 'whole' ? [CAMP, BRIDGE] : [CAMP];
    const list: Placed[] = [
        ...(base ? floorOf([20, 100, -76, 0], [STREAM, GORGE]) : []),
        ...lawn(CAMP),
        patch(59, -36.4, 5.8, 4.2),
        trail([
            [56.5, -28.2],
            [56.9, -31],
            [58, -34],
        ]),
        trail([
            [61, -38],
            [63.8, -41],
            [64.5, -44],
        ]),
        tent,
        fireplace,
        posts,
        post(62.5, -42.9),
        post(50.6, -31.4),
        boulder(48.6, -34, 0.7, 3),
        boulder(70.4, -31, 0.6, 4),
        ...gorge(GORGE),
        ...(bridge === 'broken' ? [bridgeAt(drawBroken)] : []),
        ...(bridge === 'whole' ? [bridgeAt(drawBridge)] : []),
        ...(base ? [home, ...left, ...river(STREAM)] : []),
        ...edgeOf(areas),
        ...grow(areas, [34, 84, -43.9, -28], {
            bare: [STREAM],
            seed: 23,
            flowers: '#f0a93f',
        }),
        ...beyond(areas),
    ];
    return [
        { key: base ? 'always' : 'camp', list },
        { key: 'camp tree', list: [leafy({ x: 74.6, z: -36 }, 4.4, 2)] },
    ];
};
