/** The light on the train. Each is one object, as the street wants it. */
import type { MoodLight } from '@/features/town/engine/sky';
import type { Sky } from '../../../street/chapter';

/** Five o'clock in the afternoon, and five o'clock again. */
export const AFTERNOON: MoodLight = {
    sky: '#ffd0a0',
    ambient: '#d2b4ea',
    ambientPower: 0.74,
    sun: '#ffd79a',
    sunPower: 0.66,
    sunAt: [7, 13, 11],
    lamp: 0.35,
    stars: 0,
    paint: '#fff0dc',
};
/** In the tunnel you only see where things are. */
const TUNNEL: MoodLight = {
    sky: '#0a0614',
    ambient: '#5f58b0',
    ambientPower: 0.17,
    sun: '#8890ff',
    sunPower: 0.02,
    sunAt: [7, 13, 11],
    lamp: 0.25,
    stars: 0,
    paint: '#302a52',
};
const FLASH: MoodLight = {
    sky: '#3b3560',
    ambient: '#f2f0ff',
    ambientPower: 1.05,
    sun: '#ffffff',
    sunPower: 0.8,
    sunAt: [2, 12, 12],
    lamp: 1,
    stars: 0,
    paint: '#ffffff',
};
/** Everything runs backwards. */
const BACK: MoodLight = {
    sky: '#7c5bc0',
    ambient: '#b6a0ff',
    ambientPower: 0.78,
    sun: '#e7c0ff',
    sunPower: 0.4,
    sunAt: [7, 13, 11],
    lamp: 0.8,
    stars: 0,
    paint: '#d8c6ff',
};
/** Nothing moves. */
const FROZEN: MoodLight = {
    ...AFTERNOON,
    sky: '#b7bfe6',
    ambient: '#b9c0f0',
    ambientPower: 0.76,
    sun: '#dfe6ff',
    sunPower: 0.4,
    paint: '#dfe4ff',
};
const EVENING: MoodLight = {
    sky: '#e78f7c',
    ambient: '#b690d8',
    ambientPower: 0.7,
    sun: '#ffb06a',
    sunPower: 0.72,
    sunAt: [-9, 8, 9],
    lamp: 0.8,
    stars: 0,
    paint: '#ffdcc4',
};
export const SKIES = {
    day: { mood: AFTERNOON },
    tunnel: { mood: TUNNEL },
    flash: { mood: FLASH },
    back: { mood: BACK },
    frozen: { mood: FROZEN },
    evening: { mood: EVENING },
} satisfies Record<string, Sky>;
