/** One look at the man behind the noise. */
import type { Shot } from '../../../../street/data/film';

export const film: readonly Shot[] = [
    {
        picture: 'rule-island/boss',
        seconds: 7,
        move: [
            [50, 40, 1.3],
            [50, 50, 1.02],
        ],
        front: [],
        lamps: [
            [14, 60, 9],
            [86, 60, 9],
        ],
        bu: { x: 0.12, y: 0.84, height: 0.26 },
        lines: [],
        rain: 0,
        noises: [
            { at: 0.1, name: 'storm' },
            { at: 2.2, name: 'horn' },
            { at: 4, name: 'storm' },
        ],
        title: 2.4,
    },
];
