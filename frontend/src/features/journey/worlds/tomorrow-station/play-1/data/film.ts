/** The news for tomorrow, a tower on a hill, and somebody who eats paper. */
import type { Shot } from '../../../../street/data/film';
import { bu, ngan } from '../../kit/words';

const calm = { front: [], rain: 0 } as const;
export const film: readonly Shot[] = [
    {
        ...calm,
        picture: 'tomorrow-station/film-1',
        seconds: 9,
        move: [
            [50, 52, 1.3],
            [46, 48, 1.08],
        ],
        lamps: [[44, 40, 10]],
        bu: { x: 0.82, y: 0.97, height: 0.4 },
        lines: [
            {
                at: 0.8,
                line: ngan(
                    'Good morning. Here is the news for tomorrow.',
                    'Chào buổi sáng. Sau đây là tin của ngày mai.',
                ),
            },
            {
                at: 5.6,
                line: bu('For tomorrow?', 'Của ngày mai á?'),
                bu: 'surprise',
            },
        ],
        noises: [
            { at: 0.1, name: 'fizz' },
            { at: 0.5, name: 'music' },
        ],
    },
    {
        ...calm,
        picture: 'tomorrow-station/film-2',
        seconds: 7,
        move: [
            [46, 66, 1.35],
            [58, 40, 1.12],
        ],
        lamps: [],
        bu: { x: 0.2, y: 0.97, height: 0.32 },
        lines: [
            {
                at: 1.2,
                line: bu(
                    "That's the tower on my ticket!",
                    'Đúng cái tháp trên vé của mình!',
                ),
                bu: 'happy',
            },
        ],
        noises: [],
    },
    {
        ...calm,
        picture: 'tomorrow-station/film-3',
        seconds: 8,
        move: [
            [32, 56, 1.3],
            [62, 52, 1.16],
        ],
        lamps: [],
        bu: { x: 0.14, y: 0.98, height: 0.32 },
        lines: [
            {
                at: 1.4,
                line: bu(
                    'Everybody is getting ready, but for what?',
                    'Ai cũng đang chuẩn bị, mà chuẩn bị cho cái gì?',
                ),
                bu: 'think',
            },
        ],
        noises: [],
    },
    {
        ...calm,
        picture: 'tomorrow-station/film-4',
        seconds: 11,
        move: [
            [50, 50, 1.02],
            [52, 44, 1.5],
        ],
        lamps: [],
        bu: { x: 0.16, y: 0.99, height: 0.3 },
        lines: [
            {
                at: 1.6,
                line: bu(
                    'Somebody is eating the news. Will you help me put it back together?',
                    'Có ai đó đang ăn bản tin. Bạn giúp mình ghép nó lại nhé?',
                ),
                bu: 'surprise',
            },
        ],
        noises: [
            { at: 0.4, name: 'munch' },
            { at: 1.2, name: 'munch' },
            { at: 6.6, name: 'munch' },
        ],
        title: 7.6,
    },
];
