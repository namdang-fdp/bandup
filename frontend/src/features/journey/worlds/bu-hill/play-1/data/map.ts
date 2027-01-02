/** Chapter 1 on the hill: where everything lies at eight in the morning, and where it may go. */
import { MOODS, type MoodLight } from '@/features/town/engine/sky';
import { C } from '@/features/town/kit/draw';
import type { Point } from '../../../../street/chapter';
import { createHill } from '../../place/hill';
import type { FolkId } from '../../place/folk';
import type { ThingId } from '../../place/models';
import { raise, thing } from '../../place/pieces';
import { inRoom, TERRACES, type HouseId } from '../../place/spots';

/** Light while it rains over you. */
export const WET: MoodLight = {
    ...MOODS.morning,
    sky: '#9fb0cf',
    ambient: '#a9b4e2',
    ambientPower: 0.6,
    sun: '#cfd8ff',
    sunPower: 0.36,
    paint: '#dfe4ff',
};

const h1 = TERRACES[1].h;
const h7 = TERRACES[7].h;
export const people: Record<FolkId, Point & { face: number; seat?: number }> = {
    sau: { x: -9.95, z: 0.66, y: h1, face: 0.1, seat: 0.45 },
    minh: { ...inRoom(3, 4.35, -3.3), face: 0.5 },
    linh: { x: 27.2, z: 1.05, y: h7, face: 0 },
    binh: { x: -23.5, z: 2.3, y: 0, face: 0.2, seat: 0.45 },
};
/** Where he stands once the chair is free. */
export const aside = { x: -24.7, z: 2, y: 0 };

/** Where a thing lies once nobody uses it any more. */
export const lies: Record<ThingId, Point> = {
    guitar: { x: -9.2, z: 0.62, y: h1 + 0.45 },
    pot: inRoom(3, 4.1, -4.2, 0.8),
    helmet: inRoom(3, 3.35, -2.6, 0.03),
    clock: { x: 28.25, z: 0.8, y: h7 + 0.44 },
    lamp: inRoom(5, 6.74, -1.1, 0.64),
    chair: { x: -23.5, z: 2.3, y: 0 },
};
/** The first is right. The other two are in the order of `not`. */
type Goal = {
    house: HouseId;
    /** `reach` is the spot on the floor that counts, when the thing hangs too far over a bed. */
    spots: readonly (Point & {
        face?: number;
        tilt?: number;
        reach?: { x: number; z: number };
    })[];
};
export const goes: Record<ThingId, Goal> = {
    guitar: {
        house: 3,
        spots: [
            { ...inRoom(3, 1.3, -4.52, 1.2), reach: inRoom(3, 0.75, -3.5) },
            { ...inRoom(3, 0.1, -1.1, 0.95), face: Math.PI / 2 },
            {
                ...inRoom(3, 1.75, -3.55, 0.6),
                tilt: -1.4,
                reach: inRoom(3, 2.1, -3.5),
            },
        ],
    },
    pot: {
        house: 1,
        spots: [
            inRoom(1, 3.9, -4.35, 1),
            inRoom(1, 0.26, -1.3, 1),
            inRoom(1, 5.1, -3.95, 0.03),
        ],
    },
    helmet: {
        house: 7,
        spots: [
            { ...inRoom(7, 2.56, -0.7, 1.4), face: Math.PI / 2 },
            inRoom(7, 2.45, -4.45, 1.4),
            inRoom(7, 4.2, -4.1, 0.68),
        ],
    },
    clock: {
        house: 3,
        spots: [
            inRoom(3, 6.4, -4.15, 1.84),
            inRoom(3, 0.5, -4, 0.62),
            inRoom(3, 2.75, -4.2, 0.63),
        ],
    },
    lamp: {
        house: 7,
        spots: [
            inRoom(7, 0.42, -3.85, 0.72),
            inRoom(7, 0.42, -1.6, 0.72),
            inRoom(7, 0.42, -2.75, 1.12),
        ],
    },
    chair: {
        house: 5,
        spots: [
            { ...inRoom(5, 3.6, -3.75, 0.02), face: 0 },
            { ...inRoom(5, 1.6, -0.85, 0.02) },
            inRoom(5, 5.25, -2.6, 0.02),
        ],
    },
};
/** What Bu looks at first. */
export const strange = {
    lamp: lies.lamp,
    tank: inRoom(5, 0.85, -4.05, 0.62),
    gap: inRoom(5, 3.6, -3.75, 0.05),
};
export const TANK_AT = strange.tank;
export const CAT_AT = inRoom(5, 1.6, -4.05, 0.62);
export const START = { ...inRoom(5, 3.6, -1.6), face: 0 };

export const map = createHill({
    mood: MOODS.morning,
    start: START,
    time: [8, 0],
    extra: [
        raise(h1, { piece: 'bench', at: [-9.6, 0.55] }),
        thing(
            [28.25, 0.8],
            h7,
            ({ inked }) => {
                inked.box(0.5, 0.42, 0.5, '#d9a066', 0, 0, 0);
                inked.box(0.08, 0.425, 0.51, C.butter, 0, 0, 0);
            },
            [[-0.25, 0.25, -0.25, 0.25, 0.42]],
        ),
    ],
});
