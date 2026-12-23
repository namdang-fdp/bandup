export type Mood = 'morning' | 'noon' | 'dusk' | 'night';

export type MoodLight = {
    sky: string;
    /** Light from everywhere, which also colours the shade. */
    ambient: string;
    ambientPower: number;
    sun: string;
    sunPower: number;
    sunAt: readonly [x: number, y: number, z: number];
    /** How lit the windows are. */
    lamp: number;
    stars: number;
    /** Tint for paint and pen strokes, which take no light. */
    paint: string;
};

export const MOODS: Record<Mood, MoodLight> = {
    morning: {
        sky: '#f9d3de',
        ambient: '#d9c4ea',
        ambientPower: 0.66,
        sun: '#f2ffd0',
        sunPower: 0.62,
        sunAt: [9, 15, 11],
        lamp: 0,
        stars: 0,
        paint: '#ffffff',
    },
    noon: {
        sky: '#a6dbe6',
        ambient: '#bcd0f2',
        ambientPower: 0.66,
        sun: '#fff3cf',
        sunPower: 0.66,
        sunAt: [4, 19, 7],
        lamp: 0,
        stars: 0,
        paint: '#ffffff',
    },
    dusk: {
        sky: '#ffb98a',
        ambient: '#b79be0',
        ambientPower: 0.62,
        sun: '#ffc27a',
        sunPower: 0.8,
        sunAt: [15, 7.5, 9],
        lamp: 0.45,
        stars: 0,
        paint: '#ffe2c4',
    },
    night: {
        sky: '#3a3566',
        ambient: '#a99fdc',
        ambientPower: 0.58,
        sun: '#9db4ff',
        sunPower: 0.24,
        sunAt: [8, 14, 12],
        lamp: 1,
        stars: 1,
        paint: '#a9a6dc',
    },
};

/** Lamps make the shade in a room warmer and brighter than outside. `mix` is their share of its colour. */
export const INDOORS = { shade: '#ffe9c4', mix: 0.6, power: 0.82 };

export const moodNames = Object.keys(MOODS) as Mood[];

export function moodAt(hour: number): Mood {
    if (hour < 5 || hour >= 19) return 'night';
    if (hour < 10) return 'morning';
    return hour < 16 ? 'noon' : 'dusk';
}

/** How far around the player shadows reach, in metres: past the end of any stretch. */
export const SHADOW = 26;
const STEP = 5;

/** Moves in steps, so shadows are drawn again only now and then. */
export const shadowCentre = (x: number, z: number): [x: number, z: number] => [
    Math.round(x / STEP) * STEP,
    Math.round(z / STEP) * STEP,
];
