/** The yard of the market at sunset, and the blank page in front of the hall. */
import type { StreetMap } from '../../../street/chapter';
import { drawn, own, paving, solid } from '../../../street/data/parts';
import type { Area, Spot } from '../../../street/logic/spot';
import { GATE, hall, SUNSET } from '../place/hall';
import {
    DARK_WOOD,
    drawCrate,
    palm,
    plantPot,
    slabs,
    TILE,
    WOOD,
} from '../place/parts';

/** Where you fight. West of it stand the counters, east of it goes the ramp. */
export const ARENA: Area = [7.4, 21.6, 18.6, 30];
/** Its foot, in front of the gate. */
export const PAGE = { x: 14.5, z: 16.4, wide: 7 };

/** Up, along the top, and down again. */
export const RAMP = {
    x0: 23,
    x1: 26.4,
    up: 19.6,
    top: 22.6,
    down: 27,
    end: 30,
};
export const RAMP_H = 1.1;
export const rampAt = (x: number, z: number): number => {
    const { x0, x1, up, top, down, end } = RAMP;
    if (x < x0 || x > x1 || z < up || z > end) return 0;
    if (z < top) return ((z - up) / (top - up)) * RAMP_H;
    if (z > down) return ((end - z) / (end - down)) * RAMP_H;
    return RAMP_H;
};
/** Low enough to jump over: two rows of crates across the way in the west. */
const ROWS = [22.4, 27.2] as const;
/** Nothing that you have to pick up lies on them. */
export const onCrates = ({ x, z }: Spot) =>
    x < 7.9 && ROWS.some((row) => Math.abs(row - z) < 1.1);

export const AT = {
    start: { x: 14.5, z: 28 },
    /** From here you throw a word onto the page. */
    page: { x: 14.5, z: 18.9 },
    na: { x: 11.2, z: 31.9 },
    nga: { x: 17.6, z: 31.9 },
    long: { x: 16, z: 32.2 },
    phuc: { x: 9.4, z: 32 },
    /** Where you practise. */
    bench: { x: 12.4, z: 31.3 },
    envelope: { x: 14.5, z: 21.4 },
    apple: { x: 20.8, z: 32.4 },
    /* When the market is open again */
    openNa: { x: 12.5, z: 24.6 },
    openLong: { x: 16.2, z: 25.7 },
    openNga: { x: 17.4, z: 23.6 },
    openPhuc: { x: 10.9, z: 25.8 },
} as const satisfies Record<string, Spot>;

/** Once round the yard: over the crates, along the south, and over the ramp. */
export const FLIGHT: readonly Spot[] = [
    { x: 14.5, z: 21 },
    { x: 8, z: 19.6 },
    { x: 4.6, z: 20.4 },
    { x: 4.4, z: 28.8 },
    { x: 7, z: 30.6 },
    { x: 14, z: 27.6 },
    { x: 20.4, z: 29.4 },
    { x: 24.7, z: 30.8 },
    { x: 24.7, z: 19 },
    { x: 20, z: 20.4 },
];

const ramp = drawn(({ inked }) => {
    const { x0, x1, up, top, down, end } = RAMP;
    const x = (x0 + x1) / 2;
    const wide = x1 - x0;
    for (const [from, to, side] of [
        [up, top, 1],
        [down, end, -1],
    ] as const) {
        const long = to - from;
        const slope = Math.hypot(long, RAMP_H);
        const n = 7;
        for (let i = 0; i < n; i++) {
            const k = (i + 0.5) / n;
            inked.box(
                wide,
                0.08,
                slope / n - 0.03,
                i % 2 ? '#c98d55' : '#d9a066',
                x,
                (side > 0 ? k : 1 - k) * RAMP_H - 0.07,
                from + k * long,
                { rot: [-side * Math.atan2(RAMP_H, long), 0, 0] },
            );
        }
        for (const edge of [x0, x1])
            inked.cyl(
                0.05,
                0.06,
                RAMP_H,
                DARK_WOOD,
                edge,
                0,
                side > 0 ? to : from,
            );
    }
    const n = 9;
    for (let i = 0; i < n; i++) {
        const deep = (down - top) / n;
        inked.box(
            wide,
            0.08,
            deep - 0.03,
            i % 2 ? '#c98d55' : '#d9a066',
            x,
            RAMP_H - 0.07,
            top + (i + 0.5) * deep,
        );
    }
    for (const edge of [x0, x1])
        for (const z of [top, (top + down) / 2, down])
            inked.cyl(0.07, 0.07, RAMP_H + 0.42, WOOD, edge, 0, z);
    for (const edge of [x0, x1])
        inked.box(
            0.08,
            0.08,
            down - top,
            TILE,
            edge,
            RAMP_H + 0.36,
            (top + down) / 2,
        );
});

const rows = drawn(({ inked }) => {
    const colors = ['#e0559a', '#f2b63a', '#5fb3b3', '#8f67b8'];
    for (const [k, z] of ROWS.entries())
        for (let i = 0; i < 6; i++)
            drawCrate(
                inked,
                2.55 + i * 0.82,
                0,
                z,
                0.78,
                0.42,
                0.7,
                colors[(i + k) % 4],
            );
});

const base = hall({
    start: { ...AT.start, face: Math.PI },
    yard: true,
    mood: SUNSET,
    middle: 22,
    without: ['tower'],
    crates: ROWS.map((z) => [2.1, 7.1, z - 0.38, z + 0.38, 0.42] as const),
    always: [
        slabs([0.2, 29.8, 14.4, 33.7], ['#f3e3ca', '#e6d0b4'], 0.004),
        paving(0.2, 29.8, 14.4, 33.7),
        ramp,
        solid(RAMP.x0 - 0.08, RAMP.x0, RAMP.up + 0.5, RAMP.end - 0.5, 1.5),
        solid(RAMP.x1, RAMP.x1 + 0.08, RAMP.up + 0.5, RAMP.end - 0.5, 1.5),
        rows,
        // The way in the west ends at the wall.
        solid(0, 2.1, ROWS[0] - 0.4, ROWS[1] + 0.4, 1.2),
        own([1.1, 24.8], {
            draw({ inked }) {
                for (const z of [-1.6, -0.5, 0.6, 1.7])
                    drawCrate(inked, 0, 0, z, 1, 0.9, 0.95, '#c98d55');
            },
        }),
        // In front of the gate: nobody goes behind the page.
        solid(GATE.x0 - 0.5, GATE.x1 + 0.5, 15.9, 16.6, 3),
        plantPot(9.4, 15.6, 1.3),
        plantPot(19.6, 15.6, 1.3),
        palm(28.4, 19.4, 1.1),
        palm(1.4, 31.8),
        palm(28.2, 32.4, 0.9),
    ],
});
export const map: StreetMap = {
    ...base,
    place: {
        ...base.place,
        groundAt: (x, z) => rampAt(x, z) || base.place.groundAt(x, z),
    },
    intro: {
        from: { x: 17, y: 3, z: 33 },
        at: { x: 14.5, y: 5.4, z: 16 },
        face: Math.PI,
    },
};
