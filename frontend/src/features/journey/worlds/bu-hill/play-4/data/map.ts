/** Chapter 4: the hill at five o'clock with its doors shut, and a street for running that lies apart. */
import { MOODS } from '@/features/town/engine/sky';
import type { Point } from '../../../../street/chapter';
import type { Spot } from '../../../../street/logic/spot';
import { createHill } from '../../place/hill';
import { DOOR, inRoom, roomArea, type HouseId } from '../../place/spots';
import type { DoorId } from './talk';

export const HOUSE: Record<DoorId, HouseId> = { sau: 1, minh: 3, linh: 7 };
const middle = (DOOR.x0 + DOOR.x1) / 2;
/** Where Bu stands to ring, where the bell is, and where somebody opens. */
export const bellOf = (id: DoorId): Point =>
    inRoom(HOUSE[id], DOOR.x1 + 0.22, 0.25, 1.15);
export const stepOf = (id: DoorId) => ({
    ...inRoom(HOUSE[id], middle, 1.05),
    face: Math.PI,
});
export const insideOf = (id: DoorId) => ({
    ...inRoom(HOUSE[id], middle, -0.75),
    face: 0,
});
/** A shut door is a wall. */
export const shutOf = (
    id: DoorId,
): [number, number, number, number, number] => {
    const [x0, , , z1] = roomArea(HOUSE[id]);
    return [x0 + DOOR.x0, x0 + DOOR.x1, z1 - 0.12, z1 + 0.1, 9];
};
/** Behind the glass of number 1. */
export const WINDOW = inRoom(1, 4.6, 0.16, 1);
export const START = { x: -16.2, z: 2.6, face: 1.4 };

/** The cart at the top, and who sees it roll away. */
export const CART_TOP: Point & { face: number } = {
    x: 25,
    z: 3.7,
    y: 4.8,
    face: -Math.PI / 2,
};
export const LOOK_TOP: Spot & { face: number } = {
    x: 27.5,
    z: 2.9,
    face: -Math.PI / 2,
};
export const LINH_TOP = { x: 28.3, z: 3.7, face: -Math.PI / 2 };
/** On the number of the house, where the false Bu sits. */
export const perchOf = (id: DoorId): Point =>
    inRoom(HOUSE[id], 2.95, 0.3, 1.97);
/** The running street starts here and goes north and down. */
export const TRACK = { x: 70, z: 0, y: 0 };
/** In the yard, where it stops. */
export const CART_END: Point & { face: number } = {
    x: -24.6,
    z: 2.6,
    y: 0,
    face: 0.5,
};
export const AT_CART = { x: -23.1, z: 3.1, face: -1.8 };
/** Where Kiki flies to. */
export const AWAY: Point = { x: -19, z: -4, y: 9 };

export const map = createHill({
    mood: { ...MOODS.dusk, sunAt: [-13, 9, 9] },
    start: START,
    time: [17, 0],
});
