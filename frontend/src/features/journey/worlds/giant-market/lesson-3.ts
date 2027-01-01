/** After chapter 3: bigger, the biggest, as big as. */
import { choice, gap, t, tiles, type Lesson } from '../../data/lesson';
import { builtOf } from './kit/spoken';
import { ALL } from './play-3/talk';

export const lesson: Lesson = {
    id: 'lesson-3',
    after: 'play-3',
    scene: {
        background: 'giant-market/film-3',
        actors: [{ who: 'na', pose: 'panic', x: 0.66, y: 1, size: 0.62 }],
        bu: { x: 0.24, y: 0.94, size: 0.32 },
    },
    lines: [
        {
            who: 'na',
            en: 'That hen is more dangerous than a dinosaur.',
            vi: 'Con gà đó nguy hiểm hơn cả khủng long.',
        },
        ...builtOf(ALL),
    ],
    rule: {
        text: [
            'Tính từ ngắn thêm -er than và the -est. Tính từ dài dùng more … than và the most.',
            'Bằng nhau thì as … as. Nhớ good, better, the best và bad, worse, the worst.',
        ],
        pair: [
            t('Na is as tall as Bu.', 'Na cao bằng Bu.'),
            t('Na is taller than Bu.', 'Na cao hơn Bu.'),
        ],
    },
    exercises: [
        choice(
            'gm3-1',
            t('This shop is ___ than that one.', 'Tiệm này rẻ hơn tiệm kia.'),
            ['more cheap', 'cheaper', 'cheapest'],
            1,
            'Cheap ngắn nên thêm -er, rồi tới than.',
        ),
        choice(
            'gm3-2',
            t(
                "It's the ___ bag in the market. It costs 900 coins!",
                'Đây là cái túi đắt nhất chợ. Nó giá 900 xu!',
            ),
            ['more expensive', 'expensivest', 'most expensive'],
            2,
            'Nhất trong cả chợ, mà expensive dài nên dùng the most.',
        ),
        gap(
            'gm3-3',
            t(
                'Now Na is as small ___ a button.',
                'Giờ Na nhỏ bằng một cái cúc áo.',
            ),
            ['as'],
            ['than', 'as', 'like'],
            'As … as đi thành cặp: as small as.',
        ),
        choice(
            'gm3-4',
            t(
                'My old phone was ___ than this one. I want it back!',
                'Điện thoại cũ của mình tốt hơn cái này. Mình muốn lấy lại!',
            ),
            ['good', 'better', 'the best'],
            1,
            'So hai cái với than, good đổi thành better.',
        ),
        tiles(
            'gm3-5',
            t('Say it in English.', 'Con gà mái to hơn con mèo.'),
            ['the hen', 'is', 'bigger', 'than', 'the cat'],
            'Nói con gà trước, và chỉ cần bigger, không thêm more.',
            { extra: ['more big'] },
        ),
        tiles(
            'gm3-6',
            t('Say it in English.', 'Cái túi này không to bằng cái kia.'),
            ['this bag', "isn't", 'as big', 'as', 'that one'],
            'Không bằng thì nói not as … as.',
            { extra: ['than'] },
        ),
        tiles(
            'gm3-7',
            t('Say it in English.', 'Cái ghế của mình cũ hơn cái bàn.'),
            ['my chair', 'is', 'older', 'than', 'my desk'],
            'Old ngắn nên thêm -er, rồi tới than.',
            { extra: ['more old'] },
        ),
    ],
    words: [
        t('narrow', 'hẹp'),
        t('wide', 'rộng'),
        t('cheap', 'rẻ'),
        t('dangerous', 'nguy hiểm'),
        t('gap', 'khe hở'),
        t('path', 'lối đi'),
        t('button', 'cái cúc'),
        t('follow', 'đi theo'),
    ],
};
