/** After chapter 2: any one, or the one you both know. */
import { choice, gap, t, tiles, type Lesson } from '../../data/lesson';
import { builtOf } from './kit/spoken';
import { ALL } from './play-2/talk';

const NOTHING = '(không cần gì)';

export const lesson: Lesson = {
    id: 'lesson-2',
    after: 'play-2',
    scene: {
        background: 'giant-market/film-1',
        actors: [{ who: 'phuc', pose: 'confused', x: 0.66, y: 1, size: 0.62 }],
        bu: { x: 0.24, y: 0.94, size: 0.32 },
    },
    lines: [
        {
            who: 'phuc',
            en: "I'm holding a ladder. Now what?",
            vi: 'Bác đang giữ một cái thang đây. Rồi sao?',
        },
        ...builtOf(ALL),
    ],
    rule: {
        text: [
            'Nhắc lần đầu hoặc cái nào cũng được: a, và an trước nguyên âm khi đọc. Cả hai người đều biết là cái nào: the.',
            'Nói chung cả loài, cả loại thì không cần mạo từ: Cats love fish.',
        ],
        pair: [
            t('Take a green box.', 'Lấy một hộp xanh, hộp nào cũng được.'),
            t('Take the green box.', 'Lấy đúng cái hộp xanh đó.'),
        ],
    },
    exercises: [
        choice(
            'gm2-1',
            t(
                "Look! I've found ___ old umbrella. Whose is it?",
                'Nhìn này! Mình nhặt được một cái ô cũ. Của ai thế?',
            ),
            ['a', 'an', 'two'],
            1,
            'Old bắt đầu bằng nguyên âm, nên là an old umbrella.',
        ),
        choice(
            'gm2-2',
            t(
                'I bought a bag and a hat. ___ bag was very cheap.',
                'Mình mua một cái túi và một cái mũ. Cái túi rẻ lắm.',
            ),
            ['A', 'An', 'The'],
            2,
            'Cái túi vừa nhắc ở câu trước, giờ ai cũng biết cái nào.',
        ),
        choice(
            'gm2-3',
            t("Na's mother is ___ engineer.", 'Mẹ của Na là kỹ sư.'),
            ['an', 'a', NOTHING],
            0,
            'Nói nghề nghiệp cần a hoặc an. Engineer bắt đầu bằng nguyên âm.',
        ),
        choice(
            'gm2-4',
            t(
                '“Which box do you want?” “___ one next to the hat, please.”',
                '“Bạn lấy hộp nào?” “Cho mình cái cạnh cái mũ.”',
            ),
            ['A', 'An', 'The'],
            2,
            'Đúng cái ở cạnh cái mũ, không phải cái nào cũng được.',
        ),
        choice(
            'gm2-5',
            t(
                "I love animals, but I'm afraid of ___. They're so big!",
                'Mình thích động vật, nhưng mình sợ bò. Chúng to quá!',
            ),
            ['cow', 'a cows', 'cows'],
            2,
            'Nói cả loài thì dùng số nhiều, không cần a hay the.',
        ),
        tiles(
            'gm2-6',
            t('Say it in English.', 'Cô ấy mua một cái ô ở chợ.'),
            ['she bought', 'an', 'umbrella', 'at the market'],
            'Umbrella bắt đầu bằng nguyên âm, nên là an umbrella.',
            {
                extra: ['a'],
                also: [['at the market', 'she bought', 'an', 'umbrella']],
            },
        ),
        gap(
            'gm2-7',
            t(
                "It's raining. Please close ___ window next to you.",
                'Trời mưa rồi. Bạn đóng giúp cái cửa sổ cạnh bạn nhé.',
            ),
            ['the'],
            ['an', 'the', NOTHING],
            'Cái cửa sổ cạnh bạn: cả hai đều biết cái nào, nên dùng the.',
        ),
    ],
    words: [
        t('rope', 'dây thừng'),
        t('ladder', 'cái thang'),
        t('umbrella', 'cái ô'),
        t('tower', 'toà tháp'),
        t('receipt', 'biên lai'),
        t('drum', 'cái trống'),
        t('seller', 'người bán'),
        t('hold', 'giữ, cầm'),
    ],
};
