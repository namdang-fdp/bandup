import type { Point } from '../../../../street/chapter';
import { away, type Spot } from '../../../../street/logic/spot';
import { solid } from '../../../../street/data/parts';
import { MOODS } from '@/features/town/engine/sky';
import {
    AT,
    NORTH,
    shops,
    shut,
    signOf,
    town,
    type ShopId,
} from '../../place/town';
import { TRAYS, type HelpId, type Tray } from './talk';

export const START = { x: 24.6, z: 0.6, face: Math.PI, yaw: 0 };
export const CART = { x: 29.6, z: -4.2 };
export const SHELF = { x: 23.6, z: NORTH + 0.95 };
/** Where the trays lie, and where one of them goes. */
export const TABLE = { x: 34, z: -4.9, w: 4.4 };
export const FRONT = { x: 27.6, z: NORTH + 2.1 };
export const trayAt = (tray: Tray) => ({
    x: TABLE.x + (TRAYS.indexOf(tray) - 1) * 1.45,
    z: TABLE.z,
});

/** Who stands where at noon. */
export const PEOPLE = {
    ba: { x: 28.1, z: -3.9, face: 0.3 },
    /** With the flour in his arms. */
    baBox: { x: 25.3, z: -4.6, face: 0.1 },
    baFront: { x: 25.2, z: -5.4, face: 0.3 },
    thu: { x: 10.4, z: 2.6, face: 0.3 },
    khang: { x: 35.3, z: 5.6, face: 0.6 },
    guest: { x: 39.9, z: 6.3, face: -0.5 },
    /** In the queue, where he belongs. */
    queue: { x: 37.1, z: 5.7, face: 0.1 },
} as const;
/** They get ready, each for something else: nobody has understood the news. */
export const OTHERS = [
    { x: 4, z: 4, face: 0.4 },
    { x: 18.5, z: 4.6, face: -0.3 },
    { x: 33, z: 2.6, face: 0.5 },
] as const;
export const KHANG_WAY: readonly Spot[] = [
    { x: 30, z: 4.2 },
    { x: 18, z: 3.2 },
    { x: 16, z: -0.5 },
];

export const helpAt: Record<HelpId, Point> = {
    apples: { ...PEOPLE.ba, y: 1.75 },
    box: { ...PEOPLE.baBox, y: 1.75 },
    thu: { ...PEOPLE.thu, y: 1.6 },
    bus: { ...PEOPLE.guest, y: 1.6 },
};
/** Under each sign, where the end of the rope is in reach. */
export const ropeAt = (id: ShopId): Spot => ({
    x: signOf(id).x,
    z: NORTH + 2.1,
});
export const SHOPS = Object.keys(shops) as ShopId[];
export const SPEAKER: Point = { ...AT.speaker, y: 1.9 };
export const VOICE: Point = { ...AT.speaker, y: 3.5 };
/** In front of the clock, and its board in the south-east. */
export const HAND: Point = { x: AT.clock.x, z: AT.clock.z + 1.2, y: 2.1 };
export const BOARD: Point = { ...AT.board, y: 1.9 };
export const nearBa = (spot: Spot) => away(spot, PEOPLE.baFront) < 3;

export const map = town({
    at: START,
    add: [
        solid(CART.x - 0.75, CART.x + 0.75, CART.z - 0.5, CART.z + 0.5, 1),
        solid(SHELF.x - 0.9, SHELF.x + 0.9, SHELF.z - 0.3, SHELF.z + 0.3, 1.2),
        solid(
            TABLE.x - TABLE.w / 2,
            TABLE.x + TABLE.w / 2,
            TABLE.z - 0.45,
            TABLE.z + 0.45,
            0.8,
        ),
        solid(
            AT.board.x - 0.2,
            AT.board.x + 0.2,
            AT.board.z - 0.15,
            AT.board.z + 0.15,
            1.8,
        ),
        solid(...shut.school),
        solid(...shut.hill),
    ],
    mood: MOODS.noon,
    intro: {
        from: { x: 31, y: 15, z: 21 },
        at: { x: 24, y: 1, z: -3 },
        face: Math.PI,
    },
    time: [11, 30],
});
