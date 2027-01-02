/** The roof terrace on top of the hill, the yard behind it, and three flat roofs to the east. */
import { MOODS, type MoodLight } from '@/features/town/engine/sky';
import { toPlace } from '@/features/town/kit/assemble';
import { C } from '@/features/town/kit/draw';
import type { Placed } from '@/features/town/kit';
import type { Point, StreetMap } from '../../../../street/chapter';
import { ground, paving, round, solid } from '../../../../street/data/parts';
import type { Spot } from '../../../../street/logic/spot';
import type { FolkId } from '../../place/folk';
import { LOOKS } from '../../place/hill';
import {
    bank,
    facade,
    lampPost,
    mango,
    parapet,
    parapetZ,
    pots,
} from '../../place/pieces';
import type { SceneId, SpotId } from './talk';

export const TERRACE = { x0: -9, x1: 9, z0: -7, z1: 5 } as const;
/** The neighbours stand down there and look up. */
export const YARD_H = -0.5;
export const ROOFS = [
    { x0: 12, x1: 22 },
    { x0: 25, x1: 35 },
    { x0: 38, x1: 48 },
] as const;
export const ROOF_Z = { z0: -5, z1: 4 } as const;
/** Where each plank begins. They are 3 m long. */
export const PLANKS = [TERRACE.x1, ROOFS[0].x1, ROOFS[1].x1] as const;
export const START = { x: 0, z: 2.6, face: Math.PI };
/** On the wall between the terrace and the yard. */
export const THRONE: Point = { x: 0, y: 0.34, z: -6.85 };

type Stand = Spot & { face: number };
export const people: Record<FolkId, Stand> = {
    sau: { x: -6.3, z: -9.5, face: 0.25 },
    minh: { x: 3.7, z: -9.4, face: -0.1 },
    linh: { x: 7.7, z: -10.1, face: -0.3 },
    binh: { x: 9.9, z: -9.7, face: -0.5 },
};
export const YARD_TABLE = { x: -3.3, z: -9.7 };
/** Which part of the yard a question is about. */
export const FOCUS: Record<SceneId, number> = {
    pot: -5.6,
    dance: 3.9,
    cat: -4,
    lamp: 6,
};
/** The house of Linh. */
export const HOUSE7: readonly [number, number] = [4.1, -12];

/** Where you look for Kiki. `hides` is where it is, if it is there. */
export const spots: Record<SpotId, Point> = {
    tank: { x: 15.4, z: -2.9, y: 0 },
    top: { x: 15.4, z: -0.1, y: 0 },
    chimney: { x: 19.6, z: -3.2, y: 0 },
    between: { x: 29.4, z: -0.9, y: 0 },
    beside: { x: 26.7, z: -1.2, y: 0 },
    bench: { x: 33, z: -3.3, y: 0 },
    red: { x: 41, z: -0.5, y: 0 },
    behind: { x: 41, z: -3, y: 0 },
    blue: { x: 45.4, z: -0.5, y: 0 },
};
/** Pots along the walls of the terrace, and how big. */
export const DECK: readonly (readonly [x: number, z: number, size: number])[] =
    [
        [-8.3, -3.6, 0.85],
        [-8.4, -2.4, 0.6],
        [-8.3, 1.9, 0.7],
        [-3.2, 4.5, 0.55],
        [8.3, -3.9, 0.85],
        [8.3, 3.4, 0.8],
        [7.3, 4.4, 0.55],
    ];
type Solid = [x0: number, x1: number, z0: number, z1: number, h: number];
export const THINGS = {
    tank: { x: 15.4, z: -1.5 },
    chimney: { x: 19.6, z: -2.1 },
    plants: [
        { x: 28.1, z: -1.6 },
        { x: 30.7, z: -1.6 },
    ],
    bench: { x: 33, z: -2.3 },
    red: { x: 41, z: -1.75 },
    blue: { x: 45.4, z: -1.75 },
} as const;
const around = ({ x, z }: Spot, w: number, d: number, h = 2): Solid => [
    x - w / 2,
    x + w / 2,
    z - d / 2,
    z + d / 2,
    h,
];
export const SOLIDS: readonly Solid[] = [
    around(THINGS.tank, 1.5, 1.5),
    around(THINGS.chimney, 1, 1),
    ...THINGS.plants.map((at) => around(at, 0.9, 0.9)),
    around(THINGS.bench, 2, 0.6),
    around(THINGS.red, 1.7, 1.2),
    around(THINGS.blue, 1.7, 1.2),
];
/** A plank is not there yet. */
export const gateOf = (x: number): Solid => [x - 0.05, x + 0.15, -1.1, 1.1, 2];
/** The last roof: where the two of them sit down. */
export const TALK = {
    bu: { x: 42.2, z: 1.4, face: Math.PI / 2 },
    kiki: { x: 43.7, z: 1.3, y: 0, face: -1.2 },
    box: { x: 44.7, z: 0.7, y: 0 },
};
/** Practice on the step next to Mrs. Sau. */
export const STEP = {
    bu: { x: -5.4, z: 2.4, face: 0.5 },
    sau: { x: -6.5, z: 2.2, face: 0.6 },
};
/** Dinner on the terrace. */
export const DINNER = {
    table: { x: 0, z: -1.4, y: 0 },
    bu: { x: 0.3, z: 0.1, face: Math.PI },
    kiki: { x: -0.5, y: 0.8, z: -1.5, face: 0.25 },
    box: { x: 1.9, z: 0.4, y: 0 },
    folks: {
        sau: { x: -1.8, z: -2.4, face: 0.2 },
        linh: { x: 1, z: -2.5, face: -0.1 },
        minh: { x: 2.6, z: -1.5, face: -1.3 },
        binh: { x: -2.7, z: -1.5, face: 1.3 },
    } satisfies Record<FolkId, Stand>,
};

export const EVENING: MoodLight = {
    ...MOODS.dusk,
    sky: '#a487c9',
    ambient: '#b3a2e6',
    ambientPower: 0.66,
    sun: '#ffc79a',
    sunPower: 0.62,
    sunAt: [-9, 10, 12],
    lamp: 1,
    paint: '#f0dcf2',
};
/** The lamps go down when you have lost. */
export const DIM: MoodLight = {
    ...EVENING,
    sky: '#4c3f78',
    ambientPower: 0.46,
    sunPower: 0.2,
    paint: '#a396c4',
};

const { x0, x1, z0, z1 } = TERRACE;
const list: Placed[] = [
    ground(x0, x1, z0, z1, { color: '#d9b9c4' }),
    paving(x0 + 0.2, x1 - 0.2, z0 + 0.3, z1 - 0.2),
    // Low, so you see the yard
    parapet(x0, x1, z0 - 0.1, -0.2, -0.2, 0.42),
    parapet(x0, x1, z1 + 0.1, 0),
    parapetZ(x0 - 0.1, z0, z1, 0),
    parapetZ(x1 + 0.1, z0, -1, 0),
    parapetZ(x1 + 0.1, 1, z1, 0),
    // The yard
    ground(-13, 13, -12, -7.3, { h: YARD_H, color: '#d9c7b4' }),
    facade([-11, -12], YARD_H, LOOKS[1]),
    facade(HOUSE7, YARD_H, LOOKS[7]),
    pots(-1.6, -11.4, YARD_H, C.pink, 3),
    mango(-0.2, -12.4, YARD_H),
    lampPost(-9.4, -8.4, YARD_H),
    lampPost(11.6, -8.2, YARD_H),
    bank(-30, 62, -24, -15.5, 2, 5, 40),
    bank(-30, -13, -15.5, 12, -1.5, 6, 16),
    bank(13, 62, -15.5, -6, -2.6, 7, 26),
    bank(-30, 62, 5.4, 18, -3, 8, 40),
    ...SOLIDS.map((each) => solid(...each)),
    ...DECK.map(([x, z, size]) => round(x, z, 0.5 * size)),
    // Planks from roof to roof, with a rope on both sides
    ...PLANKS.flatMap((x) => [
        ground(x, x + 3, -0.95, 0.95, { color: '#c98442' }),
        solid(x, x + 3, -1.15, -0.95, 0.9),
        solid(x, x + 3, 0.95, 1.15, 0.9),
    ]),
];
for (const [i, roof] of ROOFS.entries()) {
    const { z0: a, z1: b } = ROOF_Z;
    list.push(
        ground(roof.x0, roof.x1, a, b, {
            color: ['#dc8a6c', '#c9b48e', '#a9b6d6'][i],
        }),
        parapet(roof.x0, roof.x1, a - 0.1, 0, 0, 0.45),
        parapet(roof.x0, roof.x1, b + 0.1, 0, 0, 0.3),
        parapetZ(roof.x0 - 0.1, a, -0.95, 0, 0.45),
        parapetZ(roof.x0 - 0.1, 0.95, b, 0, 0.3),
        ...(i === 2
            ? [parapetZ(roof.x1 + 0.1, a, b, 0, 0.45)]
            : [
                  parapetZ(roof.x1 + 0.1, a, -0.95, 0, 0.45),
                  parapetZ(roof.x1 + 0.1, 0.95, b, 0, 0.3),
              ]),
    );
}

export const map: StreetMap = {
    place: toPlace(list, { ...START, yaw: 0 }),
    groups: [{ key: 'always', list }],
    rooms: [],
    roofs: [],
    toys: [],
    puddles: [[-8.4, 4.4, 0.2]],
    sheets: [],
    crates: [],
    lamps: [
        { x: -9.4, z: -8.4 },
        { x: 11.6, z: -8.2 },
    ],
    shines: [],
    middle: 0,
    mood: EVENING,
    dry: true,
    time: [18, 30],
};
