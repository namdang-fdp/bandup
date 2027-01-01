/** Nine o'clock: a way in, and a stage that waits for somebody. */
import type { Line } from '../../../data/types';
import type { Shot } from '../../data/film';

const bu = (en: string, vi: string): Line => ({ who: 'bu', en, vi });

export const film: readonly Shot[] = [
    {
        picture: 'hall',
        seconds: 6,
        move: [
            [22, 52, 1.5],
            [40, 50, 1.1],
        ],
        front: [],
        lamps: [[48, 14, 14]],
        // The lamp behind you goes out
        dark: [{ box: [0, 0, 100, 100], until: 0.5 }],
        bu: { x: 0.3, y: 0.86, height: 0.34 },
        lines: [
            {
                at: 0.9,
                line: bu(
                    "Nine o'clock, the theatre, the back door. And don't tell Bu.",
                    'Chín giờ, nhà hát, cửa sau. Và đừng nói với Bu.',
                ),
                bu: 'think',
            },
        ],
        rain: 0.5,
        noises: [
            { at: 0.05, name: 'music' },
            { at: 0.3, name: 'door' },
        ],
    },
    {
        picture: 'stage',
        seconds: 9,
        move: [
            [50, 62, 1.35],
            [50, 46, 1.02],
        ],
        front: [],
        lamps: [
            [26.5, 16, 9],
            [50, 16, 9],
            [73, 16, 9],
        ],
        bu: { x: 0.5, y: 0.97, height: 0.34 },
        lines: [
            {
                at: 0.8,
                line: bu(
                    "Well, now I know. And I'm coming in!",
                    'Thì giờ mình biết rồi. Và mình vào đây!',
                ),
                bu: 'proud',
            },
        ],
        rain: 0,
        noises: [
            { at: 0.2, name: 'slam' },
            { at: 4.2, name: 'quiet' },
            { at: 4.4, name: 'notice' },
        ],
        title: 4.8,
    },
];
