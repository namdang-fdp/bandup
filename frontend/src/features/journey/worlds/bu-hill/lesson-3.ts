/** Lesson 3, Where, which way, what time? It follows chapter 3. */
import { choice, gap, t, tiles, type Lesson } from '../../data/lesson';
import { said } from './play-3/data/talk';

export const lesson: Lesson = {
    id: 'lesson-3',
    after: 'play-3',
    scene: {
        background: 'bu-hill/film-1',
        actors: [{ who: 'binh', pose: 'tired', x: 0.62, y: 0.97, size: 0.58 }],
        bu: { x: 0.36, y: 0.96, size: 0.33 },
    },
    lines: [said.folder],
    rule: {
        text: [
            '“under, behind, between, next to” nói vật ở đâu; “through, along, into, around” nói đi lối nào.',
            'Thời gian: “at” + giờ, “on” + ngày, “in” + buổi, tháng, năm.',
        ],
        pair: [
            t(
                'The list is in the folder.',
                'Tờ danh sách ở trong bìa hồ sơ. (Đang ở trong.)',
            ),
            t(
                'Put the list into the folder.',
                'Cho tờ danh sách vào bìa hồ sơ. (Từ ngoài vào trong.)',
            ),
        ],
    },
    exercises: [
        choice(
            'h3-1',
            t(
                'The fence has a hole. Bu is climbing ___ the hole.',
                'Hàng rào có một lỗ hổng. Bu đang chui qua lỗ.',
            ),
            ['through', 'between', 'along'],
            0,
            '“through” là đi xuyên từ bên này sang bên kia. “between” cần hai vật, “along” là đi dọc theo.',
        ),
        choice(
            'h3-2',
            t('Kiki eats ___ ten past four.', 'Kiki ăn lúc bốn giờ mười.'),
            ['on', 'in', 'at'],
            2,
            '“ten past four” là giờ, mà trước giờ dùng “at”.',
        ),
        gap(
            'h3-3',
            t(
                'There are no visitors ___ Sundays.',
                'Chủ nhật không tiếp khách.',
            ),
            ['on'],
            ['at', 'on', 'in'],
            '“Sundays” là ngày, mà trước ngày dùng “on”.',
        ),
        {
            ...choice(
                'h3-4',
                t('Which way should Bu go?', 'Nghe Linh. Bu phải đi lối nào?'),
                [
                    'Between the two ladders',
                    'Around the two ladders',
                    'Under the two ladders',
                ],
                1,
                '“Go around them”: đi vòng bên ngoài. Linh nói “Don’t” với lối ở giữa, “between”.',
            ),
            hear: {
                who: 'linh',
                en: "Don't walk between the ladders. Go around them.",
                vi: 'Đừng đi giữa hai cái thang. Đi vòng qua.',
            },
        },
        tiles(
            'h3-5',
            t('Say where the lunch box is.', 'Hộp cơm ở cạnh tờ danh sách.'),
            ['The lunch box', 'is', 'next to', 'the list.'],
            'Câu kể về hộp cơm nên nói “The lunch box” trước, rồi mới tới chỗ của nó.',
        ),
        choice(
            'h3-6',
            t(
                "The cat has a fish on its left and a fish on its right. It's ___ two fish.",
                'Con mèo có một con cá bên trái, một con cá bên phải. Nó ở giữa hai con cá.',
            ),
            ['under', 'between', 'through'],
            1,
            '“between” là ở giữa hai vật: một con bên trái, một con bên phải.',
        ),
        tiles(
            'h3-7',
            t('What does Linh do?', 'Linh thả một hòn đá vào thùng rác.'),
            ['Linh', 'drops', 'a stone', 'into', 'the bin.'],
            '“drop” cái gì “into” chỗ nào: “a stone” trước, rồi “into the bin”.',
        ),
    ],
    words: [
        t('fence', 'hàng rào'),
        t('hole', 'lỗ hổng'),
        t('ladder', 'cái thang'),
        t('folder', 'bìa hồ sơ'),
        t('seat', 'ghế ngồi'),
        t('hide', 'trốn'),
        t('balcony', 'ban công'),
        t('repeat', 'nhắc lại'),
    ],
};
