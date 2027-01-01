/** Everybody is angry, and everybody is at home. */
import type { Line } from '../../../data/types';
import type { Shot } from '../../data/film';

const line = (who: Line['who'], en: string, vi: string): Line => ({
    who,
    en,
    vi,
});

export const film: readonly Shot[] = [
    {
        picture: 'silhouettes',
        seconds: 6.5,
        move: [
            [50, 44, 1.02],
            [52, 30, 1.3],
        ],
        front: [],
        lamps: [[55, 28, 9]],
        bu: { x: 0.4, y: 0.83, height: 0.3 },
        lines: [
            {
                at: 0.8,
                line: line(
                    'bu',
                    'Three stories. And everybody looks at the theatre!',
                    'Ba câu chuyện. Mà ai cũng nhìn về nhà hát!',
                ),
                bu: 'think',
            },
        ],
        rain: 0.8,
        noises: [
            { at: 0.05, name: 'music' },
            { at: 0.5, name: 'drop' },
        ],
    },
    {
        picture: 'hall',
        seconds: 5,
        move: [
            [40, 50, 1.25],
            [24, 50, 1.45],
        ],
        front: [],
        lamps: [[48, 14, 14]],
        bu: { x: 0.28, y: 0.84, height: 0.34 },
        lines: [
            {
                at: 0.6,
                line: line(
                    'hoa',
                    "I'm not talking to Mr. Tu!",
                    'Cô không nói chuyện với chú Tư nữa!',
                ),
                bu: 'surprise',
            },
        ],
        rain: 0.3,
        noises: [{ at: 0.2, name: 'door' }],
    },
    {
        picture: 'booth',
        seconds: 7.5,
        move: [
            [60, 50, 1.3],
            [50, 50, 1.03],
        ],
        front: [],
        lamps: [[73, 15, 16]],
        bu: { x: 0.34, y: 0.84, height: 0.34 },
        lines: [
            {
                at: 0.6,
                line: line(
                    'tu',
                    "And I'm not talking to Ms. Hoa!",
                    'Chú cũng không nói chuyện với cô Hoa!',
                ),
                bu: 'confused',
            },
        ],
        rain: 0.6,
        noises: [
            { at: 0.3, name: 'slam' },
            { at: 3.6, name: 'drop' },
        ],
        title: 4,
    },
];
