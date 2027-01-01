/** The morning everybody comes home, and every house has the wrong things. */
import type { Line } from '../../../../data/types';
import type { Shot } from '../../../../street/data/film';

const bu = (en: string, vi: string): Line => ({ who: 'bu', en, vi });
export const film: readonly Shot[] = [
    {
        picture: 'bu-hill/film-1',
        seconds: 7,
        move: [
            [40, 62, 1.3],
            [52, 48, 1.08],
        ],
        front: [],
        lamps: [],
        bu: { x: 0.2, y: 0.96, height: 0.3 },
        lines: [
            {
                at: 0.9,
                line: bu(
                    'Our roofs are ready. Everybody is coming home today!',
                    'Mái nhà sửa xong rồi. Hôm nay cả xóm dọn về!',
                ),
                bu: 'happy',
            },
        ],
        rain: 0,
        noises: [
            { at: 0.05, name: 'music' },
            { at: 0.4, name: 'engine' },
        ],
    },
    {
        picture: 'bu-hill/film-2',
        seconds: 7.5,
        move: [
            [50, 52, 1.05],
            [50, 48, 1.3],
        ],
        front: [],
        lamps: [],
        bu: { x: 0.22, y: 0.97, height: 0.34 },
        lines: [
            {
                at: 0.9,
                line: bu(
                    "Wait. This isn't my lamp. And I don't have any fish!",
                    'Khoan. Đây đâu phải đèn của mình. Mình cũng có nuôi cá đâu!',
                ),
                bu: 'surprise',
            },
        ],
        rain: 0,
        noises: [
            { at: 0.2, name: 'door' },
            { at: 1, name: 'notice' },
        ],
    },
    {
        picture: 'bu-hill/film-3',
        seconds: 6.5,
        move: [
            [28, 50, 1.3],
            [68, 48, 1.3],
        ],
        front: [],
        lamps: [],
        bu: { x: 0.5, y: 0.97, height: 0.3 },
        lines: [
            {
                at: 1.1,
                line: bu(
                    'Everybody has the wrong things!',
                    'Ai cũng nhận nhầm đồ rồi!',
                ),
                bu: 'confused',
            },
        ],
        rain: 0,
        noises: [
            { at: 0.5, name: 'strum' },
            { at: 2.6, name: 'alarm' },
        ],
    },
    {
        picture: 'bu-hill/film-4',
        seconds: 9,
        move: [
            [46, 60, 1.25],
            [50, 48, 1.03],
        ],
        front: [],
        lamps: [],
        bu: { x: 0.24, y: 0.97, height: 0.34 },
        lines: [
            {
                at: 0.9,
                line: bu(
                    "And it's going to rain. Will you help me?",
                    'Mà trời sắp mưa nữa. Bạn giúp mình nhé?',
                ),
                bu: 'think',
            },
        ],
        rain: 0.35,
        noises: [{ at: 0.4, name: 'thunder' }],
        title: 5,
    },
];
