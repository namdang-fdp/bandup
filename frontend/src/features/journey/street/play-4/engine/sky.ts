/** The light of the three places. Each is one object, as the street wants it. */
import type { MoodLight } from '@/features/town/engine/sky';
import type { Sky } from '../../chapter';

/** Ten past eight, as an old camera saw it: pale and green. */
const PAST: MoodLight = {
    sky: '#5d958f',
    ambient: '#a9e0d0',
    ambientPower: 0.78,
    sun: '#e6fff2',
    sunPower: 0.34,
    sunAt: [6, 18, 10],
    lamp: 0.3,
    stars: 0,
    paint: '#b4dccf',
};
const YARD: MoodLight = {
    sky: '#1d1840',
    ambient: '#8f86d8',
    ambientPower: 0.56,
    sun: '#98a6ff',
    sunPower: 0.26,
    sunAt: [-9, 15, 11],
    lamp: 1,
    stars: 0,
    paint: '#9a97d4',
};
/** The shop without its lamps. */
const DARK: MoodLight = {
    ...YARD,
    sky: '#2b2350',
    ambientPower: 0.44,
    lamp: 0.15,
};
const FLASH: MoodLight = {
    ...YARD,
    sky: '#b9c3ff',
    ambient: '#e4e6ff',
    ambientPower: 0.95,
    sunPower: 0.7,
    paint: '#f2f2ff',
};

export const SKIES = {
    /** Not a drop moves while the time stands still, or runs back. */
    still: { mood: PAST, still: true },
    runs: { mood: PAST },
    yard: { mood: YARD },
    dark: { mood: DARK },
    flash: { mood: FLASH },
} satisfies Record<string, Sky>;
