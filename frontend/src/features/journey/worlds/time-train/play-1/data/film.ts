/** Night, a railway that was not there, and a clock without hands. */
import type { Line } from '../../../../data/types';
import type { Shot } from '../../../../street/data/film';

export const lines = {
    railway: {
        who: 'bu',
        en: 'There was no railway here this morning.',
        vi: 'Sáng nay ở đây làm gì có đường ray.',
    },
    aboard: {
        who: 'quang',
        en: 'All aboard for Sand Bay! We leave at five.',
        vi: 'Mời lên tàu đi Sand Bay! Năm giờ tàu chạy.',
    },
    clock: {
        who: 'bu',
        en: 'The clock has no hands. Just like the one on my ticket!',
        vi: 'Đồng hồ không có kim. Y như cái trên vé của mình!',
    },
    before: {
        who: 'bu',
        en: "Wait. Didn't this happen before?",
        vi: 'Khoan. Chuyện này xảy ra rồi mà?',
    },
} as const satisfies Record<string, Line>;

export const film: readonly Shot[] = [
    {
        picture: 'time-train/film-1',
        seconds: 7.5,
        move: [
            [46, 56, 1.18],
            [56, 50, 1.04],
        ],
        front: [],
        lamps: [
            [22.5, 43, 8],
            [26.5, 43, 8],
        ],
        bu: { x: 0.34, y: 0.8, height: 0.34 },
        lines: [{ at: 1.2, line: lines.railway, bu: 'confused' }],
        rain: 0,
        noises: [
            { at: 0.05, name: 'music' },
            { at: 4.6, name: 'whistle' },
        ],
    },
    {
        picture: 'time-train/film-2',
        seconds: 7.5,
        move: [
            [46, 50, 1.02],
            [42, 46, 1.2],
        ],
        front: [],
        lamps: [
            [26, 69, 12],
            [69, 16, 10],
        ],
        bu: { x: 0.47, y: 0.84, height: 0.34 },
        lines: [{ at: 0.9, line: lines.aboard, bu: 'happy' }],
        rain: 0,
        noises: [{ at: 0.2, name: 'door' }],
    },
    {
        picture: 'time-train/film-3',
        seconds: 9,
        move: [
            [50, 56, 1.02],
            [43, 42, 1.5],
        ],
        front: [],
        lamps: [
            [33, 36, 8],
            [52, 36, 8],
        ],
        bu: { x: 0.5, y: 0.84, height: 0.34 },
        lines: [{ at: 1.6, line: lines.clock, bu: 'surprise' }],
        rain: 0,
        noises: [{ at: 0.4, name: 'cluck' }],
    },
    {
        picture: 'time-train/film-4',
        seconds: 8.5,
        move: [
            [44, 46, 1.2],
            [48, 50, 1.02],
        ],
        front: [],
        lamps: [[25.5, 72, 12]],
        bu: { x: 0.5, y: 0.84, height: 0.34 },
        lines: [{ at: 2.9, line: lines.before, bu: 'confused' }],
        rain: 0,
        noises: [{ at: 0.05, name: 'back' }],
        title: 5.4,
    },
];
