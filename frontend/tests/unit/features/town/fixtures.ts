import type { Place } from '@/features/town/engine/walk';

/** A small yard with a tall wall, a low one, two crates and a tree. */
export const yardPlace: Place = {
    spawn: { x: 0.2, z: 4.5, face: Math.PI, yaw: 0.12 },
    edge: { x0: -11.7, x1: 11.7, z0: -7.7, z1: 7.7 },
    boxes: [
        [-6, 0, -8.2, -6.8, 3.2],
        [5, 9, 0.85, 1.15, 1],
        [1.3, 3.1, -1.05, -0.15, 0.8],
    ],
    circles: [[-8, 1, 0.22]],
    floors: [],
    uses: [],
    groundAt: (_, z) => (z < -3 ? 0.13 : 0),
};

/** Ten metres by eight, empty, with a ceiling at three. */
export const roomPlace: Place = {
    spawn: { x: 0, z: 0, face: Math.PI, yaw: 0 },
    edge: { x0: -5, x1: 5, z0: -4, z1: 4 },
    boxes: [],
    circles: [],
    floors: [],
    uses: [],
    room: { x0: -5, x1: 5, z0: -4, z1: 4, top: 3 },
    groundAt: () => 0,
};
