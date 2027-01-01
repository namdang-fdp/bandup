/** Half past five, over the clouds: somebody very big, who cannot decide. */
import type { Shot } from '../../../street/data/film';
import { said } from './talk';

export const film: readonly Shot[] = [
    {
        picture: 'if-forest/film-4',
        seconds: 4.5,
        move: [
            [62, 26, 1.5],
            [46, 62, 1.12],
        ],
        front: [],
        lamps: [[67, 11, 10]],
        bu: { x: 0.34, y: 0.8, height: 0.2 },
        lines: [],
        rain: 0,
        noises: [
            { at: 0.1, name: 'music' },
            { at: 3.2, name: 'rumble' },
        ],
    },
    {
        picture: 'if-forest/boss',
        seconds: 15,
        move: [
            [52, 34, 1.7],
            [50, 48, 1.02],
        ],
        front: [],
        lamps: [[56, 9, 9]],
        bu: { x: 0.3, y: 0.79, height: 0.22 },
        lines: [
            { at: 0.9, line: said.hello[0] },
            { at: 7.2, line: said.hello[1], bu: 'think' },
        ],
        rain: 0,
        noises: [{ at: 10.6, name: 'quiet' }],
        title: 11,
    },
];
