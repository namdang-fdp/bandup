/** Before the boss: a page that nobody has written on for twenty years. */
import type { Shot } from '../../../street/data/film';

export const film: readonly Shot[] = [
    {
        picture: 'giant-market/boss',
        seconds: 9,
        move: [
            [50, 34, 1.5],
            [50, 46, 1.14],
        ],
        front: [],
        lamps: [],
        bu: { x: 0.24, y: 0.95, height: 0.24 },
        lines: [
            {
                at: 1,
                line: {
                    who: 'page',
                    en: 'Everybody looks at me, and then they close the book.',
                    vi: 'Ai cũng nhìn tôi, rồi gấp sổ lại.',
                },
                bu: 'surprise',
            },
        ],
        rain: 0,
        noises: [{ at: 0.1, name: 'scrape' }],
    },
    {
        picture: 'giant-market/boss',
        seconds: 9,
        move: [
            [40, 62, 1.3],
            [50, 50, 1.02],
        ],
        front: [],
        lamps: [],
        bu: { x: 0.24, y: 0.95, height: 0.3 },
        lines: [
            {
                at: 0.9,
                line: {
                    who: 'bu',
                    en: "I don't know how to start. But I will.",
                    vi: 'Mình chưa biết bắt đầu thế nào. Nhưng mình sẽ viết.',
                },
                bu: 'think',
            },
        ],
        rain: 0,
        noises: [{ at: 0.2, name: 'chime' }],
        title: 5.2,
    },
];
