/** The light of the forest, hour by hour. Each is one object, as the street wants it. */
import type { MoodLight } from '@/features/town/engine/sky';
import type { Sky } from '../../../street/chapter';

/** Twenty to four, and a little rain. */
export const DRIZZLE: MoodLight = {
    sky: '#4a6f68',
    ambient: '#b4b0e2',
    ambientPower: 0.7,
    sun: '#ffe6c2',
    sunPower: 0.42,
    sunAt: [9, 15, 10],
    lamp: 0.55,
    stars: 0,
    paint: '#d6d2ee',
};
/** Inside the tunnel of roots, before and after the fireflies. */
const CAVE: MoodLight = {
    ...DRIZZLE,
    sky: '#0d0a1f',
    ambient: '#4c4690',
    ambientPower: 0.3,
    sunPower: 0.05,
    lamp: 0.3,
    paint: '#3b3868',
};
const GLOW: MoodLight = {
    ...CAVE,
    sky: '#1b1a34',
    ambient: '#a59be0',
    ambientPower: 0.52,
    sun: '#fff0a8',
    sunPower: 0.16,
    paint: '#9a96cf',
};
/** A quarter past four, and the sun is out. */
export const AFTERNOON: MoodLight = {
    sky: '#6fa06b',
    ambient: '#c3b2e6',
    ambientPower: 0.66,
    sun: '#ffe2a6',
    sunPower: 0.72,
    sunAt: [12, 12, 9],
    lamp: 0.2,
    stars: 0,
    paint: '#fff0dc',
};
/** A quarter to five. */
export const LATE: MoodLight = {
    ...AFTERNOON,
    sky: '#5d8a6c',
    ambient: '#bba6e4',
    sun: '#ffcf8c',
    sunPower: 0.7,
    sunAt: [14, 9, 9],
    lamp: 0.4,
    paint: '#ffe6c8',
};
/** Nine o'clock, last night. */
const LAST_NIGHT: MoodLight = {
    sky: '#16264e',
    ambient: '#6f8fe0',
    ambientPower: 0.56,
    sun: '#a8c8ff',
    sunPower: 0.3,
    sunAt: [-6, 15, 9],
    lamp: 1,
    stars: 1,
    paint: '#86a0e0',
};
/** Half past five, over the clouds. */
export const SUNSET: MoodLight = {
    sky: '#c98bb8',
    ambient: '#c2a0e0',
    ambientPower: 0.66,
    sun: '#ffc07a',
    sunPower: 0.72,
    sunAt: [14, 8, 9],
    lamp: 0.6,
    stars: 0,
    paint: '#ffdcc4',
};
/** The flower is open. */
const BLOOM: MoodLight = {
    ...SUNSET,
    sky: '#f0b38a',
    ambient: '#ffe0b8',
    ambientPower: 0.8,
    sun: '#fff0b0',
    lamp: 1,
    paint: '#fff4dc',
};

export const SKIES = {
    drizzle: { mood: DRIZZLE },
    cave: { mood: CAVE },
    glow: { mood: GLOW },
    afternoon: { mood: AFTERNOON },
    late: { mood: LATE },
    /** Ten past five. */
    later: { mood: { ...LATE, sky: '#6f8a6a', lamp: 0.5 } },
    night: { mood: LAST_NIGHT },
    sunset: { mood: SUNSET },
    bloom: { mood: BLOOM },
} satisfies Record<string, Sky>;
