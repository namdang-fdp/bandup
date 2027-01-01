/** Bu's Hill: a yard at the foot, four houses on their terraces, and a road that swings up past them. */
import { C } from '@/features/town/kit/draw';
import type { MoodLight } from '@/features/town/engine/sky';
import type { Placed } from '@/features/town/kit';
import { toPlace } from '@/features/town/kit/assemble';
import type { Group, StreetMap, Toy } from '../../../street/chapter';
import { ground, paving } from '../../../street/data/parts';
import { within, type Spot } from '../../../street/logic/spot';
import {
    bank,
    bed,
    bedZ,
    books,
    desk,
    doorLeaf,
    facade,
    hook,
    lampPost,
    mango,
    nail,
    parapet,
    parapetZ,
    pots,
    raise,
    ROAD as ROAD_COLOR,
    rug,
    shell,
    slope,
    stove,
    tap,
    truck,
    wallShelf,
    wallShelfZ,
    wardrobe,
    washing,
    type HouseLook,
} from './pieces';
import {
    corner,
    DOOR,
    HOUSE_IDS,
    ROOM,
    roomArea,
    SLOPES,
    TERRACES,
    YARD,
    type HouseId,
} from './spots';

export const LOOKS: Record<HouseId, HouseLook> = {
    1: {
        wall: '#f4cf6a',
        trim: '#8a5a9e',
        inside: '#ffe9b8',
        flower: C.pink,
        number: '1',
        window: 4.5,
    },
    3: {
        wall: '#86b6e0',
        trim: '#3f5f9e',
        inside: '#d3e6f7',
        flower: C.sun,
        number: '3',
        window: 4.4,
    },
    5: {
        wall: '#fff4e6',
        trim: C.pink,
        inside: '#ffe6ec',
        flower: C.blush,
        number: '5',
        window: 3.6,
    },
    7: {
        wall: '#a3cf92',
        trim: '#2f7a5c',
        inside: '#e0f2d4',
        flower: '#fffaf7',
        number: '7',
        window: 1.1,
    },
};

/** From the corner of a house to the hill. */
function rooms(id: HouseId): Placed[] {
    const { x, z } = corner(id);
    const { h } = TERRACES[id];
    const at = (dx: number, dz: number) => [x + dx, z + dz] as const;
    const back = -ROOM.d;
    if (id === 1)
        return [
            wallShelf(at(4.5, back + 0.25), h, 2.7, 0.95),
            wallShelfZ(at(0.26, -1.3), h, 1.1, 0.95),
            bedZ(at(6.35, -2.5), h, '#8a5a9e'),
            desk(at(1.5, back + 0.45), h, 1.4, 0.7, 0.7),
            rug(at(3.7, -1.9), h, 0.9, '#e0a0b8'),
        ];
    if (id === 3)
        return [
            bed(at(1.25, back + 0.62), h, C.blue),
            nail(at(1.3, back + 0.02), h, 1.75),
            nail(at(0.03, -1.1), h, 1.55, true),
            desk(at(2.75, back + 0.35), h, 0.6, 0.55, 0.62),
            stove(at(4.4, back + 0.4), h),
            wardrobe(at(6.4, back + 0.4), h),
            rug(at(3.4, -1.8), h, 0.9, C.sky),
        ];
    if (id === 5)
        return [
            bedZ(at(6.3, -3.3), h, C.pink),
            desk(at(1.15, back + 0.5), h, 2, 0.8, 0.6),
            wallShelfZ(at(6.74, -1.1), h, 1, 0.6),
            rug(at(3.6, -2), h, 0.95, C.blush),
        ];
    return [
        desk(at(0.42, -2.85), h, 0.72, 3.3, 0.72),
        books(at(0.42, -2.75), h, 0.72),
        doorLeaf(at(DOOR.x1 + 0.1, -0.1), h, '#2f7a5c'),
        hook(at(2.45, back), h, 1.5),
        bedZ(at(6.3, -3.3), h, C.leaf),
        desk(at(4.2, back + 0.45), h, 1.3, 0.7, 0.66),
        rug(at(4, -1.9), h, 0.9, C.sun),
    ];
}

const landscape = (): Placed[] => {
    const list: Placed[] = [];
    // The road and the yard
    list.push(
        ground(YARD.x0, YARD.x1, YARD.z0, YARD.z1, { color: '#d9c7b4' }),
        ...SLOPES.map(slope),
    );
    for (const id of HOUSE_IDS) {
        const { x0, x1, z0, z1, h } = TERRACES[id];
        list.push(
            ground(x0, x1, z0, z1, { h, color: ROAD_COLOR }),
            raise(h, paving(x0 + 0.2, x1 - 0.2, z0 + 0.3, z1 - 0.2)),
        );
    }
    // Low walls to the south, and what is beside the houses
    const { h: h1 } = TERRACES[1];
    list.push(
        parapet(YARD.x0, YARD.x1, YARD.z1 + 0.1, 0),
        parapet(YARD.x0, YARD.x1, YARD.z0 - 0.1, 0, 0, 1.1),
        parapetZ(YARD.x0 - 0.1, YARD.z0, YARD.z1, 0, 1.1),
        parapetZ(YARD.x1 + 0.1, YARD.z0, SLOPES[0].z0, 0, 1),
        parapetZ(YARD.x1 + 0.1, SLOPES[0].z1, YARD.z1, 0, 1),
        parapetZ(
            TERRACES[7].x1 + 0.1,
            TERRACES[7].z0,
            TERRACES[7].z1,
            TERRACES[7].h,
            1.1,
        ),
    );
    for (const { x0, x1, z0, z1, h } of SLOPES)
        list.push(
            parapet(x0, x1, z1 + 0.1, h, h + h1),
            parapet(x0, x1, z0 - 0.1, h, h + h1, 0.7),
        );
    for (const id of HOUSE_IDS) {
        const { x0, x1, z0, z1, h } = TERRACES[id];
        const c = corner(id).x;
        list.push(
            parapet(x0, x1, z1 + 0.1, h),
            parapet(x0 - 0.1, c - 0.15, z0 + 0.1, h, h, 1.3),
            parapet(c + ROOM.w + 0.15, x1 + 0.1, z0 + 0.1, h, h, 1.3),
        );
        // Where a terrace is wider than the slope that leads to it
        const before = SLOPES[HOUSE_IDS.indexOf(id)];
        const after = SLOPES[HOUSE_IDS.indexOf(id) + 1];
        for (const [x, next] of [
            [x0 - 0.1, before],
            [x1 + 0.1, after],
        ] as const) {
            if (!next) continue;
            if (next.z0 > z0) list.push(parapetZ(x, z0, next.z0, h));
            if (next.z1 < z1) list.push(parapetZ(x, next.z1, z1, h));
        }
    }
    // The hill behind, higher and higher, and the valley before it
    for (const [i, [x0, x1, top]] of (
        [
            [-46, -18, 1.6],
            [-18, -5.5, 3],
            [-5.5, 7.5, 4.4],
            [7.5, 20, 5.8],
            [20, 44, 7.2],
        ] as const
    ).entries()) {
        const z = i === 0 ? -3.3 : i === 1 || i === 4 ? -5 : -7;
        list.push(
            bank(x0, x1, -13, z, top - 1.2, i + 2, 9),
            bank(x0, x1, -24, -13, top + 0.6, i + 12, 10),
        );
    }
    list.push(
        bank(-46, 44, 11, 24, 0.02, 31, 26),
        bank(-46, -32.3, -3.3, 11, 0.4, 33, 9),
        bank(32.3, 44, -5, 11, 5.2, 34, 9),
        bank(-18.4, 32.3, 3.2, 11, -0.06, 35, 0),
        bank(-18, 32.3, 6, 11, 0, 37, 22),
        bank(-32.3, -18, 8.2, 11, 0.05, 36, 7),
        // Under the slopes, where you would see the sky
        bank(-18.4, 32.3, -7, 3.4, -0.05, 46, 0),
        // Between the houses
        bank(-18, -14.6, -5, 0.3, 0.9, 41, 4),
        bank(-5.6, -2, -7, -0.2, 1.9, 42, 1),
        bank(6.9, 10.6, -7, -1.7, 2.9, 43, 1),
        bank(19.4, 23, -7, -0.2, 4.2, 44, 4),
        bank(-5.5, 23, 3.3, 5.4, 0.9, 45, 10),
        lampPost(-18.8, 7.2, 0),
        mango(-3.8, -1.9, 1.9),
        washing(7.2, 10.3, -2.9, 2.9, 3),
        washing(7.4, 10.1, -4.4, 2.9, 5),
    );
    for (const id of HOUSE_IDS) {
        const { h, x0, z0, z1 } = TERRACES[id];
        list.push(
            pots(corner(id).x + 6.2, z0 + 0.45, h, LOOKS[id].flower, id),
            lampPost(x0 + 0.35, z1 - 0.3, h),
        );
    }
    return list;
};

export type HillOptions = {
    /** What only this chapter has. */
    extra?: readonly Placed[];
    groups?: readonly Group[];
    toys?: readonly Toy[];
    mood: MoodLight;
    start: Spot & { face: number };
    /** Without the truck: it is somewhere else. */
    noTruck?: boolean;
    time?: StreetMap['time'];
    intro?: StreetMap['intro'];
};
export const TRUCK_AT = [-28, -1.6] as const;

export function createHill({
    extra = [],
    groups = [],
    toys = [],
    mood,
    start,
    noTruck,
    time,
    intro,
}: HillOptions): StreetMap {
    const all: Group[] = [
        {
            key: 'always',
            list: [
                ...landscape(),
                ...HOUSE_IDS.flatMap((id) => [
                    shell(
                        [corner(id).x, corner(id).z],
                        TERRACES[id].h,
                        LOOKS[id],
                    ),
                    ...rooms(id),
                ]),
                raise(TERRACES[1].h, {
                    piece: 'well',
                    at: [-7.1, 3.7],
                    options: { r: 0.75 },
                }),
                tap(-13.9, 0.55, TERRACES[1].h),
                raise(TERRACES[3].h, { piece: 'bike', at: [3.6, -1.45] }),
                ...(noTruck ? [] : [truck(TRUCK_AT)]),
                ...extra,
            ],
        },
        ...HOUSE_IDS.map((id) => ({
            key: `front-${id}`,
            list: [
                facade([corner(id).x, corner(id).z], TERRACES[id].h, LOOKS[id]),
            ],
            sinks: (you: Spot) => within(roomArea(id), you),
        })),
        ...groups,
    ];
    return {
        place: toPlace(
            all.flatMap(({ list }) => list),
            { ...start, yaw: 0 },
        ),
        groups: all,
        rooms: HOUSE_IDS.map((id) => ({
            area: roomArea(id),
            h: TERRACES[id].h,
            front: `front-${id}`,
        })),
        roofs: [],
        toys,
        // The wet road of the street wants at least one of each. Both lie flat in the yard.
        puddles: [[-21.2, 6.4, 0.7]],
        sheets: [],
        crates: [],
        lamps: [{ x: -18.8, z: 7.2 }],
        shines: [],
        middle: 0,
        mood,
        dry: true,
        time,
        intro,
    };
}
