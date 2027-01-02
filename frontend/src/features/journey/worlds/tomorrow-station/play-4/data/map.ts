import { MOODS, type MoodLight } from '@/features/town/engine/sky';
import type { Box } from '@/features/town/engine/walk';
import type { Point } from '../../../../street/chapter';
import type { Area, Spot } from '../../../../street/logic/spot';
import { BOARD, GATE, H, hillMap } from '../../place/hill';
import type { Way } from './talk';

type Stand = Spot & { face: number };
export const START = { x: -1.5, z: 3.6, face: Math.PI / 2, yaw: 0 };
/** Where you go on after a reload: by the number of turnings behind you. */
export const BACK_AT: readonly Stand[] = [
    START,
    { x: 21.9, z: 0, face: Math.PI },
    { x: 30, z: -22.6, face: Math.PI / 2 },
    { x: 48, z: -22.2, face: Math.PI / 2 },
];
export const courtAt = (i: number): Stand => ({
    x: GATE.x,
    z: GATE.z[i] + 4.8,
    face: Math.PI,
});

/** Where it waits for you, and the way on which it is gone before the next turning. */
export const LEGS: readonly { from: Stand; way: readonly Spot[] }[] = [
    {
        from: { x: 3.4, z: 3.4, face: -Math.PI / 2 },
        way: [{ x: 8.6, z: 3.4 }],
    },
    {
        from: { x: 20.4, z: -9.6, face: 0 },
        way: [{ x: 26.6, z: -10.6 }],
    },
    {
        from: { x: 31, z: -22.3, face: -1.2 },
        way: [
            { x: 34.5, z: -22.3 },
            { x: 40.6, z: -19 },
        ],
    },
    {
        from: { x: 49, z: -22.2, face: -Math.PI / 2 },
        way: [
            { x: 52.5, z: -22 },
            { x: GATE.x, z: -21.6 },
            { x: GATE.x, z: -40 },
        ],
    },
];
/** Its last corner. */
export const CORNERED: Stand = { x: 55.9, z: -43.6, face: 0.1 };

/** Who calls stands here, while you are in `area`. */
export const CALLS: readonly { who: Stand; area: Area }[] = [
    { who: { x: 15.2, z: 4.6, face: -1.9 }, area: [6.4, 20, -4, 6] },
    { who: { x: 28.4, z: -7.8, face: -2 }, area: [22, 33, -16, -7] },
    { who: { x: 41.6, z: -16.9, face: -1 }, area: [37.6, 45, -24, -14] },
];
export const ways: Record<Way, Area> = {
    steps: [10.4, 13.6, -7, -2.4],
    round: [18.6, 24, -7, 6],
    store: [34, 38.3, -13.2, -8],
    tank: [26, 29.4, -24, -18.6],
    left: [46, 51, -23.6, -20.7],
    right: [46, 49.5, -17.2, -14.4],
};
/** In the middle of each turning. */
export const TURNING: readonly Point[] = [
    { x: 14, z: 3.9, y: 2.1 },
    { x: 29.4, z: -12.2, y: H + 2.1 },
    { x: 43.2, z: -18.6, y: H + 2.1 },
];
/** In front of each way: shown to somebody who was wrong twice. */
export const ENTRY: readonly Point[] = [
    { x: 20, z: 3.4, y: 2.1 },
    { x: 27.4, z: -16.4, y: H + 2.1 },
    { x: 45, z: -22.1, y: H + 2.1 },
];

/** Heaps of paper right across the way: jump over them. */
export const HEAPS: readonly Box[] = [
    [5.6, 6.1, 1, 6, 0.3],
    [20, 24, -3.4, -2.9, 0.3],
    [24, 24.5, -15, -7, 0.3],
    [35.6, 36.1, -24, -20, 0.3],
];
/** Huge sheets that the wind holds up: you have to go under them. */
export const TENTS: readonly Area[] = [
    [15.4, 16.8, 1, 6],
    [26, 34, -20.8, -19.4],
    [47, 48.4, -23.6, -20.8],
];

export const pasteAt = (i: number): Point => ({
    x: GATE.x,
    z: GATE.z[i] + 0.95,
    y: H + 1.75,
});
export const BOARD_AT: Point = { x: BOARD.x, z: BOARD.z + 1.2, y: H + 2 };
/** Scraps of paper that it has lost: you see that it came this way. */
export const SCRAPS: readonly (Spot & { leg: number })[] = [
    ...[3, 5, 7, 8.2].map((x) => ({ x, z: 3.4 + Math.sin(x) * 0.4, leg: 0 })),
    ...[20.8, 22.5, 24.4, 26].map((x) => ({
        x,
        z: -9.6 - (x - 20) * 0.16,
        leg: 1,
    })),
    ...[32, 33.4, 35, 37, 38.6, 40].map((x) => ({
        x,
        z: x < 35 ? -22.3 : -22.3 + (x - 35) * 0.6,
        leg: 2,
    })),
    ...[46.4, 48, 49.6, 51.4, 53.6].map((x) => ({
        x,
        z: -22.2 + (x % 1) * 0.3,
        leg: 3,
    })),
];

/** Seven in the evening. */
export const DUSK: MoodLight = {
    ...MOODS.dusk,
    sky: '#e58f86',
    ambient: '#a68fd8',
    lamp: 0.8,
};
/** The storm takes the light away. */
export const STORM: MoodLight = { ...MOODS.night, ambientPower: 0.66 };

export const map = hillMap(START, {
    mood: DUSK,
    intro: {
        from: { x: 34, y: 20, z: 16 },
        at: { x: 40, y: 2, z: -22 },
        face: Math.PI / 2,
    },
    time: [19, 0],
});
