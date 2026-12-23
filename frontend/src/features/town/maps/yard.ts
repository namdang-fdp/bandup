import { newId } from '../engine/batch';
import { C } from '../engine/palette';
import type { Place } from '../engine/walk';
import { createWorld } from '../engine/world';

/** An almost empty yard to try the engine in. The alley replaces it in BAND-42. */
export function buildYard(family: string) {
    const { inked, glow, ticks, sign, random, finish } = createWorld(
        41,
        family,
    );

    // Road, and a pavement one step up
    inked.box(24, 0.6, 16, C.soil, 0, -0.8, 0);
    inked.box(24.1, 0.25, 16.1, C.road, 0, -0.25, 0);
    inked.box(24.1, 0.13, 5, C.pave, 0, 0, -5.55);
    inked.box(24.1, 0.15, 0.2, C.cream, 0, 0, -3);
    for (let x = -11.6; x < 12; x += 0.8)
        ticks.box(0.018, 0.01, 4.8, C.wood, x, 0.131, -5.55);
    for (let i = 0; i < 26; i++)
        ticks.box(
            random(0.2, 0.6),
            0.01,
            0.02,
            C.ink,
            random(-11, 11),
            0.003,
            random(-2, 7.5),
            {
                rot: [0, random(-0.3, 0.3), 0],
            },
        );

    // The tall wall: a sign, and a window that lights up
    inked.box(6, 3, 0.4, C.butter, -3, 0.1, -7);
    inked.box(6.2, 0.16, 0.6, C.clay, -3, 3.1, -7);
    inked.box(2.5, 0.62, 0.08, C.blue, -4.2, 2, -6.78);
    sign('Ngõ Bậc Thang', 2.38, 0.52, -4.2, 2.31, -6.73, {
        background: C.blue,
        color: C.paper,
    });
    inked.box(1.36, 1.16, 0.08, C.cream, -1.4, 1.02, -6.78);
    glow.box(1.2, 1, 0.04, C.glassLit, -1.4, 1.1, -6.73);
    inked.box(0.05, 1, 0.05, C.cream, -1.4, 1.1, -6.71);

    // The low wall: walkers stop, the camera looks over it
    inked.box(4, 1, 0.3, C.teal, 7, 0, 1);

    inked.cyl(0.14, 0.22, 1.9, C.wood, -8, 0, 1, { sides: 9 });
    const crown = newId();
    inked.blob(1.05, C.leaf, -8, 2.6, 1, { id: crown });
    inked.blob(0.7, C.leafDark, -7.4, 2.1, 1.4);
    inked.blob(0.6, C.leaf, -8.6, 2.2, 0.6, { id: crown });

    // Two crates of one colour: only their ids keep them apart
    inked.box(0.9, 0.8, 0.9, C.wood, 1.75, 0, -0.6);
    inked.box(0.9, 0.8, 0.9, C.wood, 2.65, 0, -0.6);

    return finish();
}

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
