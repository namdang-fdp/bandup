/** Where everything is on the train, in metres. It goes west: carriage 1 is in front. */
import type { Area, Spot } from '../../../street/logic/spot';
import type { Point } from '../../../street/chapter';

export type Stand = Spot & { face: number };
export type Car = 1 | 2 | 3 | 4 | 5;
export const CARS = [1, 2, 3, 4, 5] as const;
export const LONG = 10;
/** From the aisle to the walls. */
export const SIDE = 2.1;
/** Half of the way through from one carriage to the next. */
export const GAP = 0.6;
/** You are in the way of somebody here. Next to the seats you are not. */
export const AISLE = 0.55;

export const areaOf = (car: Car): Area => [
    (car - 1) * LONG,
    car * LONG,
    -SIDE,
    SIDE,
];
export const carOf = (x: number) =>
    Math.max(1, Math.min(5, Math.floor(x / LONG) + 1)) as Car;
export const CAR_NAMES = {
    1: { en: 'First carriage', vi: 'Toa đầu' },
    2: { en: 'Seats', vi: 'Toa ghế' },
    3: { en: 'Dining car', vi: 'Toa ăn' },
    4: { en: 'Kitchen', vi: 'Bếp' },
    5: { en: 'Luggage', vi: 'Hành lý' },
} as const;

/** You get on here, every time. */
export const BEGIN = { x: 1.6, z: 0.9, face: Math.PI / 2, yaw: 0 };

/* Carriage 1 */
export const BOOTH: Area = [3.4, 5.9, -SIDE, -0.95];
export const QUANG: Stand = { x: 4.3, z: -0.35, face: 0.1 };
export const HANDLE: Point = { x: 8.9, z: -1.95, y: 1.3 };

/* Carriage 2 */
export const KHOA: Stand = { x: 13, z: -1.5, face: 0 };
export const AN: Stand = { x: 17.3, z: -1.5, face: 0 };
export const BOX: Point = { x: 18.15, z: -1.55, y: 0.5 };
export const WINDOW: Point = { x: 17.5, z: -2, y: 1.35 };
export const SUITCASE: Point = { x: 15.2, z: 0.1, y: 0 };
export const RACK: Point = { x: 15.2, z: -1.8, y: 1.86 };

/* Carriage 3 */
export const TABLES: readonly Spot[] = [
    { x: 21.8, z: -1.35 },
    { x: 24.2, z: -1.35 },
    { x: 26.2, z: 1.4 },
];
export const CLOCK: Point = { x: 27.2, z: -1.97, y: 1.5 };
export const HOURGLASS: Point = { x: 29.1, z: -1.55, y: 0.72 };
export const PICTURE: Point = { x: 24.2, z: -1.97, y: 1.55 };

/* Carriage 4 */
export const VY: Stand = { x: 33.2, z: -0.75, face: 0.1 };
export const POT: Point = { x: 33.2, z: -1.6, y: 0.9 };
export const BREAD: Point = { x: 35.4, z: -1.6, y: 0.9 };
export const CUPS: Point = { x: 36.9, z: -1.6, y: 0.9 };
export const SPOON: Point = { x: 38.2, z: -1.6, y: 0.9 };
export const LIST: Point = { x: 31.3, z: -1.97, y: 1.45 };
export const LAMP: Point = { x: 39.2, z: -1.6, y: 0.9 };

/* Carriage 5 */
export const LOCKER: Point = { x: 46, z: -1.7, y: 1 };

/** One in every carriage, next to the door. */
export const CORDS: readonly Point[] = CARS.map((car) => ({
    x: car * LONG - 0.75,
    z: -1.9,
    y: 1.65,
}));
/** What time it is, over the seats. */
export const DIALS: readonly Point[] = [2.6, 11, 20.9, 30.9, 44].map((x) => ({
    x,
    z: -1.96,
    y: 2.02,
}));
/** Middle and width of every window. */
export const WINDOWS: readonly (readonly [x: number, w: number])[] = [
    [1.4, 1.5],
    [7.1, 1.7],
    [11.7, 1.3],
    [14.2, 1.4],
    [WINDOW.x, 1.9],
    [21.8, 1.5],
    [32.3, 1.3],
    [42, 1.5],
    [48.4, 1.5],
];
