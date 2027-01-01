/** Where things are in the theatre, in metres: one house of its own, 59 by 26. */
import type { Area, Spot } from '../../logic/spot';
import type { Box } from '@/features/town/engine/walk';
import type { Suspect } from '../../../data/types';
import type { Hide, Row } from '../logic/lights';
import type { GuestId, ProofId, Way } from './talk';

type Place = Spot & { y: number };
type Stand = Spot & { face: number };

/** The boards of the stage, and the floor under the roof. */
export const UP = 0.6;
export const TOP = 2.61;

export const PORCH: Area = [-1, 9, 5, 8.6];
export const WINGS: Area = [-1, 24, -4, 4.6];
export const STAGE: Area = [24, 40, -4.5, 3.6];
export const SEATS: Area = [24, 40, 3.6, 13];
export const HALL: Area = [40, 58, 8, 13];
export const FOYER: Area = [41.5, 58, -4, 3];
export const MUSIC: Area = [41.5, 58, -12.5, -4];
export const LOFT: Area = [25, 37, -12.5, -6];

/* The back door */

export const DOOR = { x: 3, z: 5, w: 1.4 };
export const BEGIN = { x: 4.7, z: 7, face: Math.PI, yaw: 0 };
/** Where you read the three papers, and where you stand inside. */
export const AT_DOOR: Place = { x: DOOR.x, z: 5.5, y: 1.9 };
export const INSIDE: Stand = { x: DOOR.x, z: 3.6, face: Math.PI };

/* Behind the stage */

const hide = (id: Hide['id'], x: number, z0: number, z1: number): Hide => ({
    id,
    box: [x, x + 0.9, z0, z1, 1.35],
    area: [x - 1.35, x, z0 - 0.3, z1 + 0.3],
});
export const ROWS: readonly Row[] = [
    [hide('boxes', 7.2, -0.95, 0.95)],
    [hide('costumes', 12.9, -3.45, -1.3), hide('moon', 12.9, 1.5, 3.65)],
    [hide('horse', 18.6, -3.45, -1.3), hide('tree', 18.6, 1.5, 3.65)],
];
/** You stand here behind it. */
export const behind = ({ box: [x0, , z0, z1] }: Hide): Spot => ({
    x: x0 - 0.5,
    z: (z0 + z1) / 2,
});
/** The open floor behind each row: a lamp goes round in two of them. */
export const OPEN: readonly Spot[] = [
    { x: 10.1, z: 0 },
    { x: 15.9, z: 0 },
    { x: 21.4, z: 0 },
];
/** The voice of the Fox comes out of these. */
export const HORNS: readonly Place[] = [5, 12.4, 19.6].map((x) => ({
    x,
    z: -3.7,
    y: 3.3,
}));
/** Under a sheet: you see it only when you pass. */
export const SECRET: Spot = { x: 15.8, z: -3.4 };
/** On to the stage. */
export const WAY_IN: Area = [24.5, 40, -4.5, 3.6];

/* The stage */

export const BOARDS: Area = [24.4, 39.6, -2.4, 3.3];
/** He sits up there. */
export const BEAM = { x: 32, z: -3.7, y: UP + 4.15 };
export const ENTER: Stand = { x: 26, z: 1.4, face: 0.6 };
export const PEOPLE: Record<Suspect, Stand> = {
    nam: { x: 28, z: -1.9, face: 0.1 },
    hoa: { x: 31.4, z: -1.9, face: 0 },
    tu: { x: 34.8, z: -1.9, face: -0.1 },
};
/** A sign for every part he reads, and its rope. */
export const SIGNS = [25.6, 28.8, 32, 35.2, 38.4].map((x) => ({
    x,
    z: -3.05,
    y: UP + 2.9,
}));
export const ropeOf = (i: number): Place => ({
    x: SIGNS[i].x + 1.05,
    // In front of the three, so nobody stands in your way
    z: -1.2,
    y: UP + 1.15,
});
/** The lamp you push along, and where it shines. */
export const RAIL = { from: 25.2, to: 38.4, z: 0.75, start: 26.3 };
export const LIT_Z = -1.55;
export const STANDS: Record<ProofId, Place> = {
    shoes: { x: 25.9, z: 2.75, y: UP + 1 },
    paper: { x: 30, z: 2.75, y: UP + 1 },
    note: { x: 34, z: 2.75, y: UP + 1 },
    camera: { x: 38.1, z: 2.75, y: UP + 1 },
};
/** In front of the curtain, for a bow that nobody asked for. */
export const ENCORE: Stand = { x: 32, z: 5.2, face: 0 };
/** From the middle of the seats: the whole stage is in the picture. */
export const VIEW = {
    from: { x: 32, y: 7.7, z: 11.9 },
    at: { x: 32, y: 2.6, z: -0.9 },
};
/** Nearer, and low, like somebody in the first row. */
export const CURTAIN = {
    from: { x: 32, y: 3.4, z: 15.5 },
    at: { x: 32, y: 2.9, z: 0 },
};

/* The chase */

/** His way from the beam to the first corner. */
export const FLIGHT: readonly Spot[] = [
    { x: 32, z: 3 },
    { x: 32, z: 5 },
    { x: 32, z: 11 },
    { x: 41.5, z: 10.8 },
    { x: 45.5, z: 10.8 },
];
export const DOORS = {
    blueCurtain: { x: 44, color: '#4f7fc4' },
    redCurtain: { x: 49, color: '#c8323c' },
    redDoor: { x: 54, color: '#c8323c' },
} as const;
/** Who sees him, and from where they call. */
export const CALLS: readonly { who: Suspect; at: Stand; area: Area }[] = [
    { who: 'hoa', at: { x: 46.5, z: 8.7, face: 0 }, area: [39, 58, 8, 13] },
    { who: 'tu', at: { x: 50.5, z: -3.2, face: 0 }, area: FOYER },
    { who: 'nam', at: { x: 53, z: -8.4, face: -0.3 }, area: MUSIC },
];
/** You took this way when you are here. */
export const WAYS: Record<Way, Area> = {
    blueCurtain: [42.6, 45.4, 5.2, 7.2],
    redCurtain: [47.8, 50.2, 3, 6.6],
    redDoor: [52.6, 55.4, 5.2, 7.2],
    stairs: [41.5, 46.2, -3.6, -0.2],
    arch: [54, 56, -6, -4.3],
    piano: [41.5, 45.6, -12.5, -10.3],
    drums: [48.4, 51.2, -12.5, -11.1],
    bass: [54.4, 57.4, -12.5, -11.1],
};
/** Where a puppet of him jumps up, in the ways that go nowhere. */
export const PUPPETS: Partial<Record<Way, Stand>> = {
    blueCurtain: { x: 44, z: 5.65, face: 0 },
    redDoor: { x: 54, z: 5.65, face: 0 },
    stairs: { x: 42.4, z: -2.9, face: 0.9 },
    drums: { x: 50.7, z: -12, face: 0 },
    bass: { x: 57, z: -12, face: -0.3 },
};
/** Where he waits to tease you after a wrong turn, one for each corner. */
export const TEASES: readonly Stand[] = [
    { x: 49, z: 12.2, face: -0.3 },
    { x: 48.6, z: 0.6, face: -0.3 },
    { x: 47.6, z: -6.2, face: 0.4 },
];
/** Where you see him for a moment when you come round a corner. */
export const GLIMPSES: readonly Stand[] = [
    { x: 45.5, z: 10.8, face: -1.2 },
    { x: 49.4, z: -1.2, face: 0 },
    { x: 49.5, z: -8.4, face: 0.6 },
];
/** Out of breath, next to the big lamps. */
export const CORNER: Stand = { x: 28.6, z: -9.4, face: 1.2 };
export const FACING: Spot = { x: 31, z: -8.9 };
/** From the stairs to the middle. */
export const STEPS_UP: Stand = { x: 36, z: -10.6, face: -1.2 };
/** The others have run after you. */
export const LISTEN: Record<Suspect, Stand> = {
    nam: { x: 32.6, z: -11.5, face: -0.9 },
    hoa: { x: 33.8, z: -10.7, face: -1.1 },
    tu: { x: 35, z: -9.8, face: -1.2 },
};
export const CONFESSES: Stand = { x: 32.4, z: -9.9, face: -0.4 };
/** You go on here after a reload, by how many corners you have passed. */
export const RESUME: readonly Stand[] = [
    { x: 32, z: 4.9, face: 0 },
    { x: 49, z: 2.2, face: Math.PI },
    { x: 55, z: -5, face: Math.PI },
    { x: 40.9, z: -11.2, face: -Math.PI / 2 },
];
/** Low enough to jump over. */
export const CRATES: readonly Box[] = [
    [35.2, 35.6, 9.9, 13, 0.32],
    [47.8, 50.2, 4.6, 5, 0.32],
    [51.6, 52, -4, 3, 0.32],
];
/** A broken stair keeps you down here. */
export const STAIRS: Area = [41.5, 44, -4, -0.6];

/* The party */

export const AISLE: Stand = { x: 32, z: 5.4, face: Math.PI };
export const PRESENT: Place = { x: 32, z: 0.9, y: UP + 0.55 };
export const CAKE: Spot = { x: 32, z: -2.9 };
export const GUESTS: Record<GuestId, Stand> = {
    nam: { x: 28.9, z: -0.9, face: 0.3 },
    hoa: { x: 30.1, z: -2, face: 0.1 },
    tu: { x: 34, z: -2, face: -0.1 },
    fox: { x: 35.2, z: -0.7, face: -0.3 },
    lan: { x: 27.2, z: 0.6, face: 0.5 },
    vendor: { x: 26.6, z: -1.7, face: 0.4 },
    auntie: { x: 37, z: -1.8, face: -0.4 },
    uncle: { x: 37.2, z: 0.7, face: -0.5 },
};
