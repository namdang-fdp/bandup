/** Three stories, one board, and the question of the chapter. */
import type { Line } from '../../../data/types';
import type { Shot } from '../../data/film';

const bu = (en: string, vi: string): Line => ({ who: 'bu', en, vi });

export const film: readonly Shot[] = [
    {
        picture: 'silhouettes',
        seconds: 5.5,
        move: [
            [50, 46, 1.03],
            [50, 56, 1.2],
        ],
        front: [],
        lamps: [[55, 28, 9]],
        bu: { x: 0.4, y: 0.83, height: 0.32 },
        lines: [
            {
                at: 0.8,
                line: bu(
                    'Three people told me three stories.',
                    'Ba người kể cho mình ba câu chuyện.',
                ),
                bu: 'think',
            },
        ],
        rain: 0.8,
        noises: [
            { at: 0.05, name: 'music' },
            { at: 0.4, name: 'drop' },
        ],
    },
    {
        picture: 'cork',
        seconds: 10,
        move: [
            [50, 52, 1.04],
            [50, 46, 1.18],
        ],
        front: [],
        lamps: [[15, 14, 20]],
        bu: { x: 0.24, y: 0.97, height: 0.4 },
        lines: [
            {
                at: 0.6,
                line: bu(
                    "One of them can't be true.",
                    'Một trong số đó không thể đúng.',
                ),
                bu: 'confused',
            },
            {
                at: 3.4,
                line: bu(
                    "People forget things. Paper doesn't.",
                    'Người thì hay quên. Giấy thì không.',
                ),
                bu: 'proud',
            },
        ],
        rain: 0.4,
        noises: [{ at: 3.4, name: 'write' }],
        title: 6.6,
    },
];
