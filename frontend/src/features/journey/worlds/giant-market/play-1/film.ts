/** Before chapter 1: an apple as big as a house, and a wand that listens to every word. */
import type { Shot } from '../../../street/data/film';

export const film: readonly Shot[] = [
    {
        picture: 'giant-market/film-1',
        seconds: 7.5,
        move: [
            [40, 55, 1.28],
            [50, 50, 1.02],
        ],
        front: [],
        lamps: [],
        bu: { x: 0.68, y: 0.8, height: 0.26 },
        lines: [
            {
                at: 1,
                line: {
                    who: 'bu',
                    en: "That's the biggest apple in the world!",
                    vi: 'Quả táo to nhất thế giới luôn!',
                },
                bu: 'surprise',
            },
        ],
        rain: 0,
        noises: [
            { at: 0.05, name: 'music' },
            { at: 0.4, name: 'scrape' },
        ],
    },
    {
        picture: 'giant-market/film-2',
        seconds: 7.5,
        move: [
            [36, 46, 1.3],
            [56, 52, 1.04],
        ],
        front: [],
        lamps: [],
        bu: { x: 0.56, y: 0.84, height: 0.25 },
        lines: [
            {
                at: 1,
                line: {
                    who: 'nga',
                    en: 'Nothing is the right size today!',
                    vi: 'Hôm nay chẳng có món nào đúng cỡ!',
                },
                bu: 'lookAround',
            },
        ],
        rain: 0,
        noises: [{ at: 0.5, name: 'jolt' }],
    },
    {
        picture: 'giant-market/film-3',
        seconds: 9,
        move: [
            [50, 52, 1.04],
            [70, 44, 1.42],
        ],
        front: [],
        lamps: [[80, 43, 14]],
        // Out of the picture: only the wand is here
        bu: { x: -0.5, y: 0.9, height: 0.1 },
        lines: [
            {
                at: 0.9,
                line: {
                    who: 'long',
                    en: 'Our magic wand listens to every word. Every single word.',
                    vi: 'Đũa thần của chợ nghe từng chữ một. Đúng từng chữ.',
                },
            },
        ],
        rain: 0,
        noises: [{ at: 0.3, name: 'chime' }],
    },
    {
        picture: 'giant-market/film-4',
        seconds: 9,
        move: [
            [52, 50, 1.02],
            [55, 60, 1.34],
        ],
        front: [],
        lamps: [],
        bu: { x: 0.3, y: 0.84, height: 0.15 },
        lines: [
            {
                at: 0.9,
                line: {
                    who: 'phuc',
                    en: 'Help! I only asked for more sugar!',
                    vi: 'Cứu! Tôi chỉ xin thêm đường thôi mà!',
                },
                bu: 'surprise',
            },
        ],
        rain: 0,
        noises: [{ at: 0.4, name: 'burst' }],
        title: 5.4,
    },
];
