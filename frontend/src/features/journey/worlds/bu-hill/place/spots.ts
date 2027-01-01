/** Where things are on the hill, in metres. All chapters of this world share it. Nothing here draws. */
import type { Area, Spot } from '../../../street/logic/spot';

export type HouseId = 1 | 3 | 5 | 7;
export const HOUSE_IDS = [1, 3, 5, 7] as const;

/** How much every slope rises, and how long it is. */
export const RISE = 1.2;

/** A flat part of the road with a house on its north side. The road swings to the south and back. */
export type Terrace = {
    x0: number;
    x1: number;
    z0: number;
    z1: number;
    h: number;
};
export const YARD: Terrace = { x0: -32, x1: -18, z0: -3, z1: 8, h: 0 };
export const TERRACES: Record<HouseId, Terrace> = {
    1: { x0: -14.5, x1: -5.5, z0: 0, z1: 5, h: RISE },
    3: { x0: -2, x1: 7, z0: -2, z1: 3, h: RISE * 2 },
    5: { x0: 10.5, x1: 19.5, z0: -2, z1: 3, h: RISE * 3 },
    7: { x0: 23, x1: 32, z0: 0, z1: 5, h: RISE * 4 },
};
/** Slopes, each from the left up to the right. */
export const SLOPES: readonly Terrace[] = [
    { x0: -18, x1: -14.5, z0: 0.5, z1: 4.5, h: 0 },
    { x0: -5.5, x1: -2, z0: 0, z1: 3, h: RISE },
    { x0: 7, x1: 10.5, z0: -1.5, z1: 2.5, h: RISE * 2 },
    { x0: 19.5, x1: 23, z0: 0, z1: 3, h: RISE * 3 },
];

export const ROOM = { w: 7, d: 4.6, wall: 2.6 };
/** The opening, counted from the left wall. */
export const DOOR = { x0: 0.9, x1: 2.3 };

/** The corner of a house at the left end of its front. Rooms are measured from here: z is negative inside. */
export const corner = (id: HouseId): Spot => ({
    x: TERRACES[id].x0 + 1,
    z: TERRACES[id].z0,
});
/** A spot in a room, on the hill. `y` is above its floor. */
export const inRoom = (id: HouseId, x: number, z: number, y = 0) => ({
    x: corner(id).x + x,
    z: corner(id).z + z,
    y: TERRACES[id].h + y,
});
export const roomArea = (id: HouseId): Area => {
    const { x, z } = corner(id);
    return [x, x + ROOM.w, z - ROOM.d, z];
};
/** In front of the door, outside. */
export const doorOf = (id: HouseId) => inRoom(id, (DOOR.x0 + DOOR.x1) / 2, 0.8);

/** The road from the yard to the last house, along its middle. */
export const ROAD: readonly Spot[] = [
    { x: -25, z: 2.5 },
    { x: -18, z: 2.5 },
    { x: -14.5, z: 2.5 },
    { x: -5.5, z: 1.5 },
    { x: -2, z: 1.5 },
    { x: 7, z: 0.5 },
    { x: 10.5, z: 0.5 },
    { x: 19.5, z: 1.5 },
    { x: 23, z: 1.5 },
    { x: 30, z: 2.5 },
];
/** From 0 in the yard to 1 at the top: how far up a spot is. */
export const upHill = (x: number) =>
    Math.max(0, Math.min(1, (x - YARD.x0) / (TERRACES[7].x1 - YARD.x0)));
