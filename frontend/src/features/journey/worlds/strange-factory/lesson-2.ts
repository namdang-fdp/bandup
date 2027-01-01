/** Lesson 2: what has to be done, and what has been done. */
import { choice, gap, t, tiles, type Lesson } from '../../data/lesson';
import { say } from './kit/ask';
import { BESIDE, builtLines, FACING } from './kit/lesson';
import { excuse, papers } from './play-2/data';

export const lesson: Lesson = {
    id: 'lesson-2',
    after: 'play-2',
    scene: {
        background: 'strange-factory/film-4',
        actors: [{ who: 'bolt', pose: 'wary', ...FACING }],
        bu: BESIDE,
    },
    lines: [
        say(
            'bu',
            'The bottle must be cooled before it is painted.',
            'Cái bình phải được làm nguội trước khi sơn.',
        ),
        ...builtLines([excuse, ...papers]),
    ],
    rule: {
        text: [
            'Sau must, can, should, has to thì dùng be + V3.',
            'Đã làm xong rồi thì has been hoặc have been + V3.',
        ],
        pair: [
            t(
                'The door must be locked.',
                'Cửa phải được khoá. (chưa biết khoá chưa)',
            ),
            t('The door has been locked.', 'Cửa đã được khoá. (khoá rồi)'),
        ],
    },
    exercises: [
        choice(
            'f2-1',
            t(
                'The bottle must ___ before it is painted.',
                'Cái bình phải được làm nguội trước khi sơn.',
            ),
            ['cooled', 'be cooled', 'been cooled'],
            1,
            'Sau must là be + V3: must be cooled.',
        ),
        choice(
            'f2-2',
            t(
                "We can't use the lift. It ___ yet.",
                'Chúng ta không dùng thang máy được. Nó chưa được sửa.',
            ),
            ["hasn't repaired", "isn't repairing", "hasn't been repaired"],
            2,
            "Thang máy không tự sửa, nó được sửa. Chưa xong (yet): hasn't been + V3.",
        ),
        choice(
            'f2-3',
            t(
                '"The bottle is tested after it has been painted." What comes first?',
                '"Bình được thử sau khi đã sơn xong." Việc nào trước?',
            ),
            ['testing', 'painting', 'both at the same time'],
            1,
            '"Has been painted" là đã sơn xong rồi, sau đó mới thử.',
        ),
        tiles(
            'f2-4',
            t(
                'Say what must happen to every bottle.',
                'Nói xem cái bình nào cũng phải được làm gì.',
            ),
            ['Every bottle', 'has to be tested', 'with hot water.'],
            'Bình được thử, nên là has to be + V3. Thử bằng gì thì đứng sau cùng.',
        ),
        gap(
            'f2-5',
            t(
                'These cups must ___ by hand. (wash)',
                'Mấy cái cốc này phải được rửa bằng tay.',
            ),
            ['be washed'],
            ['washed', 'be washing', 'be washed', 'wash'],
            'Cốc được rửa. Sau must: be + V3.',
            'You must wash these cups by hand.',
        ),
        tiles(
            'f2-6',
            t('Put the four steps in order.', 'Xếp bốn bước theo đúng thứ tự.'),
            [
                'First, the bottle is shaped and cooled.',
                'After that, it is painted and tested.',
                'When the test has been passed, a lid is added.',
                'Finally, it is packed in a box.',
            ],
            'First đứng đầu, Finally đứng cuối. "The test has been passed" phải đến sau câu có bài thử (tested).',
        ),
        choice(
            'f2-7',
            t(
                'Put it right: "The machine has moved been to the wall."',
                'Sửa lại cho đúng: Cái máy đã được dời sát tường.',
            ),
            ['has been moved', 'has being moved', 'is been moved'],
            0,
            'Thứ tự là has, rồi been, rồi V3: has been moved.',
        ),
    ],
    words: [
        t('shape', 'tạo hình'),
        t('cool', 'làm nguội'),
        t('test', 'thử'),
        t('wrap', 'gói'),
        t('add', 'thêm vào'),
        t('order', 'thứ tự'),
        t('lock', 'khoá'),
        t('lift', 'nâng; thang máy'),
    ],
};
