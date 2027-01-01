/** The whole hall under a roof that comes down, from the tailor to the gate, and the yard. */
import { own, solid } from '../../../street/data/parts';
import type { Spot } from '../../../street/logic/spot';
import { GATE, hall, TAILOR_DOOR } from '../place/hall';
import {
    bench,
    crate,
    DARK_WOOD,
    drawCrate,
    palm,
    plantPot,
    rug,
    WOOD,
} from '../place/parts';

/** Two boards make the door of the tailor too narrow. */
export const DOOR = {
    x0: TAILOR_DOOR.x0 + 0.11,
    x1: TAILOR_DOOR.x1 - 0.11,
    z: TAILOR_DOOR.z,
    board: 1,
    /** What is left of each when the door is wide. */
    open: 0.12,
};
/** One of the windows on the sea: its frame is in the wall of the hall. */
export const WINDOW = { x: 20.45, y: 1.75, z: -13.7 };
export const ROPE = { ...WINDOW, y: 0.62, z: -12.9, short: 0.75, long: 1.6 };
export { GATE };
export const GATE_H = 2.1;

export const AT = {
    start: { x: 44.7, z: -7.6 },
    na: { x: 43.6, z: -6.6 },
    long: { x: 47.3, z: -6.7 },
    hen: { x: 42.6, z: -12 },
    /* What was brought back: where it lies, and where you stand to take it */
    shoes: { x: 48, z: -8.9, y: 0.86 },
    shoesAt: { x: 46.75, z: -8.9 },
    scarf: { x: 45.4, z: -12, y: 0 },
    scarfAt: { x: 45.2, z: -10.6 },
    button: { x: 42, z: -10.1, y: 0 },
    buttonAt: { x: 43.15, z: -9.6 },
    /* The five ways out */
    phuc: { x: 44.9, z: -5 },
    door: { x: 44.9, z: -6.4 },
    nga: { x: 41.8, z: -1.5 },
    roof: { x: 42.9, z: -1.1 },
    light: { x: 32.6, z: 2.6 },
    naLight: { x: 33.9, z: 2.2 },
    rope: { x: 20.45, z: -11.4 },
    naRope: { x: 21.7, z: -11.1 },
    gate: { x: 12.7, z: 12.6 },
    naGate: { x: 13.9, z: 13.1 },
    /* In the yard */
    yard: { x: 12.6, z: 21.4 },
    yardNa: { x: 11.3, z: 20.9 },
    yardLong: { x: 14.3, z: 20.6 },
    yardNga: { x: 15.9, z: 20.8 },
    yardPhuc: { x: 9.7, z: 20.4 },
    yardHen: { x: 17.2, z: 22.6 },
    notice: { x: 13.5, z: 15.5 },
    book: { x: 17.9, z: 20.2, y: 0.86 },
    bookAt: { x: 16.6, z: 21.4 },
} as const satisfies Record<string, Spot & { y?: number }>;

/** From everywhere to the gate, round what stands in the hall. */
export const TO_GATE = {
    door: [
        { x: 44.9, z: -3.6 },
        { x: 40.6, z: 1.9 },
        { x: 27.6, z: 2.6 },
        { x: 21.8, z: 6.9 },
        { x: 16.2, z: 8.6 },
    ],
    roof: [
        { x: 40.6, z: 1.9 },
        { x: 27.6, z: 2.6 },
        { x: 21.8, z: 6.9 },
        { x: 16.2, z: 8.6 },
    ],
    light: [
        { x: 27.6, z: 2.6 },
        { x: 21.8, z: 6.9 },
        { x: 16.2, z: 8.6 },
    ],
} as const;

export const map = hall({
    start: { ...AT.start, face: 0.5 },
    yard: true,
    always: [
        // What the rope is tied to
        own([ROPE.x, ROPE.z], {
            draw({ inked }) {
                drawCrate(inked, 0, 0, 0, 0.7, 0.55, 0.6, '#c98d55');
                inked.cyl(0.05, 0.05, 0.12, DARK_WOOD, 0, 0.55, 0);
            },
            boxes: [[-0.35, 0.35, -0.3, 0.3, 0.6]],
        }),
        // Its shutters are open.
        own([WINDOW.x, WINDOW.z], {
            draw({ inked }) {
                for (const side of [-1, 1])
                    inked.box(
                        0.75,
                        1.5,
                        0.07,
                        '#5fa04e',
                        side * 1.35,
                        1.3,
                        0.18,
                        { rot: [0, side * 0.35, 0] },
                    );
                inked.box(0.12, 0.1, 0.35, DARK_WOOD, 0, 1.62, 0.3);
            },
        }),
        // The scarf hangs over this.
        own([AT.scarf.x, AT.scarf.z], {
            draw({ inked }) {
                for (const side of [-1, 1])
                    inked.cyl(0.035, 0.05, 1.3, WOOD, side * 0.8, 0, 0);
                inked.cyl(0.03, 0.03, 1.7, WOOD, 0.85, 1.3, 0, {
                    rot: [0, 0, Math.PI / 2],
                });
            },
            boxes: [[-0.9, 0.9, -0.15, 0.5, 1.3]],
        }),
        solid(41.1, 42.7, -10.5, -9.7, 1.5),
        // The yard
        own([AT.book.x, AT.book.z], {
            draw({ inked }) {
                inked.cyl(0.06, 0.08, 0.76, DARK_WOOD, 0, 0, 0);
                inked.cyl(0.34, 0.38, 0.06, DARK_WOOD, 0, 0, 0);
                inked.box(0.9, 0.07, 0.7, WOOD, 0, 0.76, 0);
            },
            boxes: [[-0.45, 0.45, -0.35, 0.35, 0.9]],
        }),
        rug(13.5, 18.4, 7, 2, '#5fb3b3'),
        bench([3.6, 7.2, 16.2, 17.1], '#e0b070'),
        crate(21.6, 17.2),
        crate(22.7, 17.5, 0.8, 0.6, '#5f9f6a'),
        plantPot(9.9, 15.4, 1.2),
        plantPot(17.1, 15.4, 1.2),
        palm(25.4, 18.6, 1.1),
        palm(2.2, 21.5),
    ],
});
