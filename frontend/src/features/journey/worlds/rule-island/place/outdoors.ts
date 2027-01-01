/** The island under the open sky. Every chapter that plays outside stands on it. */
import type { MoodLight } from '@/features/town/engine/sky';
import type { Place } from '@/features/town/engine/walk';
import type { Placed } from '@/features/town/kit';
import { toPlace } from '@/features/town/kit/assemble';
import type { Group, StreetMap } from '../../../street/chapter';
import { ground, home, own, solid, wallX } from '../../../street/data/parts';
import type { Area } from '../../../street/logic/spot';
import {
    bench,
    bellFrame,
    boat,
    cliffs,
    clinicOutside,
    COLORS,
    hedge,
    lamp,
    mast,
    planks,
    ropes,
    ropesZ,
    ruleBoard,
    sea,
    speaker,
    stones,
    towerDoor,
    towerOutside,
    tree,
} from './parts';
import {
    BELL,
    BRIDGE,
    MAST,
    PIER,
    PLAY,
    SPEAKERS,
    SQUARE,
    TOWER,
    YARD,
} from './spots';

export const MORNING: MoodLight = {
    sky: '#bfe3ee',
    ambient: '#d3cdf0',
    ambientPower: 0.68,
    sun: '#fff1c4',
    sunPower: 0.62,
    sunAt: [-7, 16, 11],
    lamp: 0,
    stars: 0,
    paint: '#ffffff',
};

/** Where the water begins: nobody falls in. */
const shore: readonly Placed[] = [
    ropes(PIER[0], 0, PIER[2] - 0.1),
    ropes(PIER[0], 0, PIER[3] + 0.1),
    ropesZ(PIER[0] - 0.1, PIER[2], PIER[3]),
    solid(-0.3, 0, -5, -1.7, 1),
    solid(-0.3, 0, 3.1, 19.2, 1),
    solid(39, 39.2, -5, -1.35, 1),
    solid(39, 39.2, 1.35, 19.2, 1),
    solid(39, 46, -1.7, -1.4, 1),
    solid(39, 46, 1.4, 1.7, 1),
    solid(45.8, 46, -5, -1.35, 1),
    solid(45.8, 46, 1.35, 5, 1),
    ropes(46, 60, 4.7),
    ropesZ(60.1, -4.6, 4.6),
    solid(-0.3, 39.2, 19, 19.3, 1),
];

/** You can stand on it, and the chapter draws what is there. */
const unseenFloor = ([x0, x1, z0, z1]: Area): Placed =>
    own([(x0 + x1) / 2, (z0 + z1) / 2], {
        draw: () => {},
        floors: [
            [(x0 - x1) / 2, (x1 - x0) / 2, (z0 - z1) / 2, (z1 - z0) / 2, 0],
        ],
    });

const floors: readonly Placed[] = [
    ground(...PIER, { color: COLORS.plank }),
    ground(...SQUARE, { color: COLORS.stone }),
    ground(0, 39, 4.6, 5, { color: COLORS.stone }),
    ground(...PLAY, { color: '#a5d587' }),
    ground(...YARD, { color: '#dcc9d6' }),
    // Behind the houses, and behind the tower
    ground(0, 39, -12, -4.6, { color: '#a5d587' }),
    ground(46, 60, -12, -4.6, { color: '#a5d587' }),
];
const back: readonly Placed[] = [
    wallX(0, 1, -4.7, 1, '#e8cfc0'),
    hedge([1, 5.4, -5, -4.7]),
    tree(3.2, -7.4, 0.9, true, 9),
    home(5.6, 9.4, -4.8, {
        floors: 1,
        wall: '#f9cfc2',
        shop: 'florist',
    }),
    home(9.8, 14, -4.8, {
        floors: 1,
        wall: '#fff0c9',
        shop: 'banhMi',
    }),
    home(33.6, 38.4, -4.8, {
        floors: 1,
        wall: '#e6d9f2',
        shop: 'books',
    }),
    solid(0, 39, -5, -4.7, 1),
    solid(46, 60, -5, -4.7, 1),
    tree(0.2, -8.5, 1.1, false, 2),
    tree(14.9, -6, 0.95, false, 4),
    tree(39, -7.5, 1.1, true, 5),
    tree(47.6, -6.6, 0.9, false, 6),
    tree(59.4, -6.6, 1, true, 7),
];

type Options = {
    /** Your own pieces. They never sink. */
    add?: readonly Placed[];
    groups?: readonly Group[];
    /** Where you start. */
    at: Place['spawn'];
    intro?: StreetMap['intro'];
    /** The playground can be walked on. */
    play?: boolean;
    /** The bridge can move: then the chapter draws it. */
    bridge?: boolean;
    bell?: boolean;
    /** The door of the tower can open: then the chapter draws it. */
    door?: boolean;
    mood?: MoodLight;
};

export function outdoors({
    add = [],
    groups = [],
    at,
    intro,
    play = false,
    bridge = true,
    bell = true,
    door = true,
    mood = MORNING,
}: Options): StreetMap {
    const always: readonly Placed[] = [
        ...sea(),
        ...floors,
        ...(bridge
            ? [
                  ground(...BRIDGE, { color: COLORS.plank }),
                  planks(BRIDGE),
                  ropes(39.3, 45.7, -1.5),
                  ropes(39.3, 45.7, 1.5),
              ]
            : [unseenFloor(BRIDGE)]),
        ...shore,
        ...back,
        planks(PIER),
        stones([0, 39, -4.5, 4.9]),
        stones([46, 60, -4.5, 4.5], '#b79fb8'),
        boat(-6, -4.6),
        clinicOutside(15.8, 33, -4.9),
        mast(MAST),
        ...(bell ? [bellFrame(BELL)] : []),
        ...SPEAKERS.map(speaker),
        ruleBoard(1.9, -4.1),
        ...(play ? [] : [hedge([0.2, 38.8, 4.75, 5.15])]),
        bench(26.6, -3.9),
        bench(29.2, -3.9),
        lamp(12.8, 4.2),
        lamp(21.4, 4.2),
        lamp(38.4, 3.8),
        lamp(47, -3.8),
        cliffs(0, 40, 19.6),
        cliffs(46, 60.5, 5.4, 1.4),
        ...add,
    ];
    const all: readonly Group[] = [
        { key: 'always', list: always },
        {
            key: 'tower',
            list: [towerOutside(TOWER), ...(door ? [towerDoor(TOWER)] : [])],
        },
        ...groups,
    ];
    return {
        place: toPlace(
            all.flatMap(({ list }) => list),
            at,
        ),
        groups: all,
        rooms: [],
        roofs: [],
        toys: [],
        // The water of the street wants one of each: far away they hurt nobody.
        puddles: [[-50, -50, 0.5]],
        sheets: [],
        crates: [],
        lamps: [{ x: -50, z: -50 }],
        shines: [],
        middle: 2,
        dry: true,
        mood,
        intro,
    };
}
