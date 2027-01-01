/** The ferry arrives, and everybody walks backwards. Four pictures, half a minute. */
import type { Line } from '../../../../data/types';
import type { Shot } from '../../../../street/data/film';

const bu = (en: string, vi: string): Line => ({ who: 'bu', en, vi });
const kien = (en: string, vi: string): Line => ({ who: 'kien', en, vi });

export const film: readonly Shot[] = [
    {
        picture: 'rule-island/film-1',
        seconds: 7.5,
        move: [
            [40, 50, 1.14],
            [56, 52, 1.04],
        ],
        front: [],
        lamps: [],
        bu: { x: 0.83, y: 0.83, height: 0.32 },
        lines: [
            {
                at: 1.6,
                line: bu(
                    'Why is everybody walking backwards?',
                    'Sao ai cũng đi lùi thế?',
                ),
                bu: 'confused',
            },
        ],
        rain: 0,
        noises: [{ at: 0.05, name: 'music' }],
    },
    {
        picture: 'rule-island/film-2',
        seconds: 8.5,
        move: [
            [50, 30, 1.25],
            [50, 52, 1.02],
        ],
        front: [],
        lamps: [],
        bu: { x: 0.5, y: 0.83, height: 0.27 },
        lines: [
            {
                at: 1.4,
                line: kien(
                    "It's the rule! We get a new one every morning.",
                    'Luật đấy! Sáng nào cũng có luật mới.',
                ),
                bu: 'lookAround',
            },
        ],
        rain: 0,
        noises: [{ at: 0.2, name: 'crackle' }],
    },
    {
        picture: 'rule-island/film-3',
        seconds: 7.5,
        move: [
            [50, 40, 1.05],
            [50, 44, 1.2],
        ],
        front: [],
        lamps: [],
        bu: { x: 0.17, y: 0.83, height: 0.3 },
        lines: [
            {
                at: 1.2,
                line: bu(
                    'Who makes these rules?',
                    'Ai đặt ra mấy luật này vậy?',
                ),
                bu: 'think',
            },
        ],
        rain: 0,
        noises: [],
    },
    {
        picture: 'rule-island/film-4',
        seconds: 10.5,
        move: [
            [40, 60, 1.02],
            [66, 40, 1.25],
        ],
        front: [],
        lamps: [[72, 20, 14]],
        bu: { x: 0.14, y: 0.83, height: 0.22 },
        lines: [
            {
                at: 1,
                line: kien(
                    'Nobody knows. And nobody may ask!',
                    'Không ai biết. Và không ai được hỏi!',
                ),
                bu: 'surprise',
            },
        ],
        rain: 0,
        noises: [{ at: 5.4, name: 'drumroll' }],
        title: 5.6,
    },
];
