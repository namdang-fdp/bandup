/** After the party: a tree on the back of a ticket, a bus, three paths that were not there before. */
import type { Shot } from '../../../street/data/film';
import { bu } from '../kit/lines';

export const film: readonly Shot[] = [
    {
        picture: 'if-forest/film-1',
        seconds: 8,
        move: [
            [50, 50, 1.02],
            [74, 62, 1.45],
        ],
        front: [],
        lamps: [[88, 40, 12]],
        bu: { x: 0.45, y: 0.77, height: 0.28 },
        lines: [
            {
                at: 1,
                line: bu(
                    'Five pieces. And this one has a tree on the back.',
                    'Năm mảnh. Mảnh này có cái cây ở mặt sau.',
                ),
                bu: 'think',
            },
        ],
        rain: 0,
        noises: [{ at: 0.1, name: 'music' }],
    },
    {
        picture: 'if-forest/film-2',
        seconds: 8,
        move: [
            [46, 55, 1.3],
            [58, 46, 1.04],
        ],
        front: [],
        lamps: [[44, 34, 5]],
        bu: { x: 0.22, y: 0.85, height: 0.22 },
        lines: [
            {
                at: 1,
                line: bu(
                    'The bus driver knows this tree. Nobody else does.',
                    'Bác tài biết cái cây này. Ngoài bác ra không ai biết.',
                ),
                bu: 'happy',
            },
        ],
        rain: 0,
        noises: [{ at: 0.3, name: 'bus' }],
    },
    {
        picture: 'if-forest/film-3',
        seconds: 8.5,
        move: [
            [50, 50, 1.02],
            [46, 46, 1.3],
        ],
        front: [],
        lamps: [
            [18, 30, 6],
            [45, 30, 6],
            [69, 30, 6],
        ],
        bu: { x: 0.45, y: 0.77, height: 0.28 },
        lines: [
            {
                at: 1.2,
                line: bu(
                    "Three paths. They weren't here a minute ago!",
                    'Ba lối đi. Một phút trước làm gì có!',
                ),
                bu: 'surprise',
            },
        ],
        rain: 0.5,
        noises: [{ at: 0.8, name: 'rumble' }],
    },
    {
        picture: 'if-forest/film-4',
        seconds: 10,
        move: [
            [60, 62, 1.35],
            [56, 44, 1.02],
        ],
        front: [],
        lamps: [[67, 11, 10]],
        bu: { x: 0.36, y: 0.8, height: 0.2 },
        lines: [
            {
                at: 1,
                line: bu(
                    'There it is. Will you help me choose the way?',
                    'Nó kia rồi. Bạn giúp mình chọn đường nhé?',
                ),
                bu: 'lookAround',
            },
        ],
        rain: 0,
        noises: [{ at: 5, name: 'quiet' }],
        title: 5.6,
    },
];
