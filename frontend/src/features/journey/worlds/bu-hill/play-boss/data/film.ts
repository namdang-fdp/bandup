/** Up on the roof, just before it begins. Nobody speaks yet. */
import type { Shot } from '../../../../street/data/film';

export const film: readonly Shot[] = [
    {
        picture: 'bu-hill/boss',
        seconds: 9.5,
        move: [
            [50, 62, 1.35],
            [50, 22, 1.02],
        ],
        front: [],
        lamps: [],
        bu: { x: 0.2, y: 0.97, height: 0.3 },
        lines: [],
        rain: 0,
        noises: [
            { at: 0.6, name: 'flap' },
            { at: 1.8, name: 'squawk' },
        ],
        title: 6.5,
    },
];
