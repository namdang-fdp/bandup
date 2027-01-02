/** Half past eight: it has the microphone. */
import type { Shot } from '../../../../street/data/film';
import { said } from './talk';

export const film: readonly Shot[] = [
    {
        picture: 'tomorrow-station/boss',
        seconds: 9,
        move: [
            [50, 74, 1.25],
            [50, 40, 1.5],
        ],
        front: [],
        lamps: [
            [25, 7, 10],
            [74, 7, 10],
        ],
        bu: { x: 0.17, y: 0.99, height: 0.34 },
        lines: [{ at: 1.2, line: said.ask, bu: 'surprise' }],
        rain: 0,
        noises: [
            { at: 0.1, name: 'growl' },
            { at: 0.9, name: 'giggle' },
            { at: 4.4, name: 'plane' },
        ],
        title: 5.4,
    },
];
