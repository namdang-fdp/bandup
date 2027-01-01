/** Chapter 2 on the hill: a line of people between number 5 and number 7, at eleven in the morning. */
import { MOODS } from '@/features/town/engine/sky';
import { C } from '@/features/town/kit/draw';
import type { Point } from '../../../../street/chapter';
import type { FolkId } from '../../place/folk';
import { createHill, TRUCK_AT } from '../../place/hill';
import { steps, thing } from '../../place/pieces';
import { inRoom, SLOPES, TERRACES } from '../../place/spots';

const h5 = TERRACES[5].h;
const h7 = TERRACES[7].h;
/** The line: from hand to hand, up the hill. */
export const people: Record<FolkId, Point & { face: number }> = {
    binh: { x: 12.6, z: 0.9, y: h5, face: 0.9 },
    minh: { x: 15.9, z: -0.3, y: h5, face: 0.3 },
    sau: { x: 18.5, z: 1.9, y: h5, face: 0 },
    linh: { x: 24.3, z: 1.5, y: h7, face: -0.6 },
};
/** Where they stand before Bu has the idea. */
export const crowd: Record<FolkId, { x: number; z: number }> = {
    binh: { x: 13, z: 1.3 },
    minh: { x: 14, z: -0.5 },
    sau: { x: 16.3, z: 0.1 },
    linh: { x: 16.6, z: 1.6 },
};
/** When they come up after the tank. */
export const upstairs: Record<
    'binh' | 'minh' | 'sau',
    { x: number; z: number }
> = {
    sau: { x: 26, z: 1.5 },
    minh: { x: 24.4, z: 2.3 },
    binh: { x: 28.6, z: 2.4 },
};
export const START = { x: 14.7, z: 1.5, face: 0 };

/** Along the top of the low wall, from far away to the fish. */
const WALL = { z: 3.1, y: h5 + 0.59 };
export const CAT_STEPS = 6;
export const catAt = (n: number): Point => ({
    x: 19 - (n / CAT_STEPS) * 4.6,
    ...WALL,
});
export const CRATE: Point = { x: 13.7, z: 2.5, y: h5 + 0.45 };
export const BUCKET: Point = { x: 14.55, z: 2.5, y: h5 };
export const STRAW: Point = { x: 16.75, z: 0.15, y: h5 };
export const BIRDS: Point = { x: 17.4, z: 3.1, y: h5 + 0.59 };
/** Where the ball lies in the end, for the cat. */
export const PLAY: Point = { x: 16.9, z: 2.2, y: h5 };
/** Linh's table. */
export const TABLE = inRoom(7, 4.2, -4.15, 0.68);
/** In front of it. */
export const AT_TABLE = inRoom(7, 4.2, -3.1);
/** Where the mirror and the eggs go. */
export const MIRROR_HOME = { ...inRoom(7, 2.45, -4.4, 0.75), face: 0 };
export const EGGS_HOME = { ...inRoom(7, 0.42, -1.7, 0.74), face: Math.PI / 2 };
/** On the roof of the cab. */
export const KIKI_AT = { x: TRUCK_AT[0] + 1.75, z: TRUCK_AT[1], y: 2.4 };

const box = (x: number, z: number, color: string, size = 0.55) =>
    thing(
        [x, z],
        h5,
        ({ inked }) => {
            inked.box(size, size * 0.8, size, color, 0, 0, 0);
            inked.box(
                0.09,
                size * 0.8 + 0.006,
                size + 0.012,
                C.butter,
                0,
                0,
                0,
            );
        },
        [[-size / 2, size / 2, -size / 2, size / 2, size * 0.8]],
    );
export const map = createHill({
    mood: MOODS.noon,
    start: START,
    time: [11, 0],
    extra: [
        steps(SLOPES[3]),
        box(11.35, 2.45, '#d9a066'),
        box(12, 2.6, '#c98d55', 0.5),
        box(11.3, -1.45, '#c98d55', 0.6),
        thing(
            [CRATE.x, CRATE.z],
            h5,
            ({ inked }) => {
                inked.box(0.95, 0.45, 0.55, C.wood, 0, 0, 0);
                inked.box(0.97, 0.05, 0.57, '#8f5b36', 0, 0.2, 0);
            },
            [[-0.47, 0.47, -0.27, 0.27, 0.45]],
        ),
    ],
});
