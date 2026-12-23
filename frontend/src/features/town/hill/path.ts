/** The stair hill, from the side: four flat stretches with a flight of steps between them. */
export const RISE = 0.29;
export const TREAD = 0.4;
export const STEPS = 10;
export const RUN = TREAD * STEPS;
export const UP = RISE * STEPS;
const FLAT = 7.4;

export const flats = [0, 1, 2, 3].map((i) => {
    const x0 = i ? (i - 1) * (RUN + FLAT) + RUN : -30;
    return { x0, x1: i ? x0 + (i === 3 ? 30 : FLAT) : 0, y: i * UP };
});

/** Where the walker rests: the foot of the hill, then B1, B2 and C1. */
export const STOPS = [
    -2.2,
    flats[1].x0 + 2.6,
    flats[2].x0 + 2.6,
    flats[3].x0 + 2.8,
];

export function groundAt(x: number) {
    const i = Math.max(
        0,
        flats.findLastIndex((flat) => x >= flat.x0),
    );
    const { x1, y } = flats[i];
    return x <= x1 || i === flats.length - 1 ? y : y + ((x - x1) / RUN) * UP;
}

/** The two stops around `p`, and how far between them. Rests at each stop instead of sliding past it. */
export function between(p: number) {
    const s = Math.min(1, Math.max(0, p)) * (STOPS.length - 1);
    const from = Math.min(STOPS.length - 2, Math.floor(s));
    const t = Math.min(1, Math.max(0, (s - from - 0.12) / 0.76));
    return { from, to: from + 1, k: t * t * t * (t * (t * 6 - 15) + 10) };
}

/** What the camera looks at, from how far and which side. `dx` and `dy` slide the picture to leave sky for the words. */
export type Frame = {
    x: number;
    y: number;
    far: number;
    turn: number;
    up: number;
    dx: number;
    dy: number;
};

const wide: Frame[] = [
    { x: 14.5, y: 6.4, far: 46, turn: -0.6, up: 0.09, dx: -0.15, dy: -0.09 },
    ...STOPS.slice(1).map((x) => ({
        x: x + 1.6,
        y: groundAt(x) + 1.9,
        far: 19.5,
        turn: -0.42,
        up: 0.1,
        dx: -0.235,
        dy: -0.1,
    })),
];
/** Phones: the words sit above the street instead of beside it. */
const tall: Frame[] = [
    { x: 13, y: 6.6, far: 92, turn: -0.92, up: 0.08, dx: 0, dy: -0.2 },
    ...STOPS.slice(1).map((x) => ({
        x: x + 0.9,
        y: groundAt(x) + 1.9,
        far: 27,
        turn: -0.42,
        up: 0.1,
        dx: 0,
        dy: -0.24,
    })),
];

/** Phones and tablets held upright show the part of the tall picture that landing.css shows, so 3D can take its place unseen. */
export const PHONE = 899;
export const TALL = 390 / 844;
/** How far down the picture that part sits: the street, then the levels. */
export const cropAt = (p: number, width: number) => {
    const { from, to, k } = between(p);
    const crop = (stop: number) => (stop ? 0.62 : width < 600 ? 0 : 0.5);
    return mix(crop(from), crop(to), k);
};

export const mix = (a: number, b: number, k: number) => a + (b - a) * k;

export function frameAt(p: number, aspect: number): Frame {
    const frames = aspect < 0.9 ? tall : wide;
    const { from, to, k } = between(p);
    const [a, b] = [frames[from], frames[to]];
    return {
        x: mix(a.x, b.x, k),
        y: mix(a.y, b.y, k),
        far: mix(a.far, b.far, k),
        turn: mix(a.turn, b.turn, k),
        up: mix(a.up, b.up, k),
        dx: mix(a.dx, b.dx, k),
        dy: mix(a.dy, b.dy, k),
    };
}

/** Back at the first step in the evening, for the end of the page. */
export const eveningFrame = (aspect: number): Frame =>
    aspect < 0.9
        ? { x: -0.1, y: 2.3, far: 30, turn: -0.5, up: 0.07, dx: 0, dy: -0.22 }
        : { x: 3, y: 2.6, far: 21, turn: -0.5, up: 0.07, dx: -0.2, dy: -0.08 };
