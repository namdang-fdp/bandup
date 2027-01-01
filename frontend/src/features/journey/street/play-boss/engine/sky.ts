/** The light in every part of the house. Each is one object, as the street wants it. */
import type { MoodLight } from '@/features/town/engine/sky';
import type { Sky } from '../../chapter';

const NIGHT: MoodLight = {
    sky: '#1d1840',
    ambient: '#8f86d8',
    ambientPower: 0.56,
    sun: '#98a6ff',
    sunPower: 0.26,
    sunAt: [-5, 16, 11],
    lamp: 1,
    stars: 0,
    paint: '#9a97d4',
};
/** Behind the stage, with every lamp out but two. */
const WINGS: MoodLight = {
    ...NIGHT,
    sky: '#150f2e',
    ambient: '#7a72c4',
    ambientPower: 0.4,
    sunPower: 0.14,
    lamp: 0.2,
    paint: '#6c68a6',
};
/** Footlights, and dust in the air. */
const STAGE: MoodLight = {
    ...NIGHT,
    sky: '#1c1236',
    ambient: '#c79ad0',
    ambientPower: 0.6,
    sun: '#ffd9a0',
    sunPower: 0.34,
    paint: '#d8b8cc',
};
/** He is angry now. */
const LAST: MoodLight = {
    ...STAGE,
    sky: '#2b0f2c',
    ambient: '#d0708c',
    ambientPower: 0.56,
    sun: '#ff9a6a',
    sunPower: 0.4,
    paint: '#e0a0a8',
};
const HOUSE: MoodLight = {
    ...STAGE,
    ambient: '#b9a0e0',
    ambientPower: 0.66,
    paint: '#cfc0e0',
};
const DARK: MoodLight = {
    ...NIGHT,
    sky: '#05020b',
    ambient: '#4a4488',
    ambientPower: 0.16,
    sunPower: 0.03,
    lamp: 0,
    paint: '#1f1c3c',
};
const PARTY: MoodLight = {
    ...STAGE,
    sky: '#3a1d52',
    ambient: '#ffd9c0',
    ambientPower: 0.78,
    sun: '#fff0c0',
    sunPower: 0.5,
    paint: '#fff0e0',
};

export const SKIES = {
    night: { mood: NIGHT },
    wings: { mood: WINGS },
    stage: { mood: STAGE },
    last: { mood: LAST },
    house: { mood: HOUSE },
    dark: { mood: DARK },
    party: { mood: PARTY },
} satisfies Record<string, Sky>;
