/** After chapter 1: what you can count, and what you cannot. */
import { choice, gap, match, t, tiles, type Lesson } from '../../data/lesson';
import { builtOf } from './kit/spoken';
import { ALL } from './play-1/talk';

const COUNT = ['đếm được', 'không đếm được'];
const counted = (n: string, word: string, yes: boolean, why: string) =>
    match(
        `gm1-3${n}`,
        `“${word}” là từ…`,
        `Đếm được hay không? “${word}”`,
        COUNT,
        [COUNT[yes ? 0 : 1]],
        why,
    );

export const lesson: Lesson = {
    id: 'lesson-1',
    after: 'play-1',
    scene: {
        background: 'giant-market/film-1',
        actors: [{ who: 'phuc', pose: 'confused', x: 0.66, y: 1, size: 0.62 }],
        bu: { x: 0.24, y: 0.94, size: 0.32 },
    },
    lines: [
        {
            who: 'phuc',
            en: 'One, two, three... nine million?',
            vi: 'Một, hai, ba... chín triệu?',
        },
        ...builtOf(ALL),
    ],
    rule: {
        text: [
            'Đếm được từng cái (egg, banana) thì dùng many, a few và thêm -s. Không đếm được (flour, milk, salt) thì dùng much, a little và động từ số ít.',
            'Muốn đếm sữa thì đếm chai: two bottles of milk.',
        ],
        pair: [
            t('How many eggs do you need?', 'Bác cần mấy quả trứng?'),
            t('How much flour do you need?', 'Bác cần bao nhiêu bột mì?'),
        ],
    },
    exercises: [
        choice(
            'gm1-1',
            t(
                'How ___ milk is there in the fridge?',
                'Trong tủ lạnh có bao nhiêu sữa?',
            ),
            ['many', 'much', 'few'],
            1,
            'Sữa không đếm được, nên hỏi bằng how much.',
        ),
        choice(
            'gm1-2',
            t('We only need ___ eggs.', 'Chúng ta chỉ cần vài quả trứng.'),
            ['a little', 'a few', 'much'],
            1,
            'Trứng đếm được, nên vài quả là a few.',
        ),
        counted(
            'a',
            'egg',
            true,
            'Nói “one egg, two eggs” nghe xuôi, nên egg đếm được.',
        ),
        counted(
            'b',
            'flour',
            false,
            'Không ai nói “one flour, two flours”. Phải đếm bao: a bag of flour.',
        ),
        counted(
            'c',
            'banana',
            true,
            'Nói “one banana, two bananas” nghe xuôi, nên banana đếm được.',
        ),
        counted(
            'd',
            'salt',
            false,
            'Không ai đếm từng hạt muối: a little salt, too much salt.',
        ),
        counted(
            'e',
            'coin',
            true,
            'Đồng xu đếm được từng đồng: one coin, two coins.',
        ),
        counted(
            'f',
            'money',
            false,
            'Money không đếm được, dù coin thì được: much money, many coins.',
        ),
        gap(
            'gm1-4',
            t(
                'Can I have two ___ of water, please?',
                'Cho tôi hai chai nước được không?',
            ),
            ['bottles'],
            ['bottle', 'bottles', 'waters'],
            'Nước không đếm được nên đếm chai. Hai chai nên có -s: two bottles.',
        ),
        choice(
            'gm1-5',
            t(
                "There isn't ___ sugar in my coffee.",
                'Cà phê của tôi không có chút đường nào.',
            ),
            ['many', 'any', 'a few'],
            1,
            'Câu phủ định, mà đường không đếm được, nên dùng any.',
        ),
        tiles(
            'gm1-6',
            t('Say it in English.', 'Trong súp nhiều muối quá.'),
            ['there is', 'too much', 'salt', 'in the soup'],
            'Muối không đếm được, nên đi với there is và too much.',
            {
                extra: ['too many'],
                also: [['in the soup', 'there is', 'too much', 'salt']],
            },
        ),
        choice(
            'gm1-7',
            t('The bread ___ still hot.', 'Bánh mì vẫn còn nóng.'),
            ['are', 'is', 'were'],
            1,
            'Bread không đếm được nên đi với động từ số ít: is.',
        ),
    ],
    words: [
        t('flour', 'bột mì'),
        t('dough', 'khối bột'),
        t('bowl', 'cái thau, bát to'),
        t('bottle', 'chai'),
        t('piece', 'miếng, mẩu'),
        t('garlic', 'tỏi'),
        t('shopping list', 'giấy đi chợ'),
        t('need', 'cần'),
    ],
};
