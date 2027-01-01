/** Lesson 3: to have something done by somebody else. */
import { choice, gap, match, t, tiles, type Lesson } from '../../data/lesson';
import { BESIDE, builtLines, FACING } from './kit/lesson';
import { jobs } from './play-3/data';

const WILL = [
    "I'll have it cut.",
    "I'll have them printed.",
    "I'll have it repaired.",
];

export const lesson: Lesson = {
    id: 'lesson-3',
    after: 'play-3',
    scene: {
        background: 'strange-factory/film-2',
        actors: [{ who: 'vinh', pose: 'shy', ...FACING }],
        bu: BESIDE,
    },
    lines: builtLines(jobs),
    rule: {
        text: [
            'Người khác làm cho mình: have + món đồ + V3.',
            'Đổi have theo thì: had, will have, am having.',
        ],
        pair: [
            t('I washed my bike.', 'Mình rửa xe đạp. (tự rửa)'),
            t(
                'I had my bike washed.',
                'Mình đem xe đạp đi rửa. (người khác rửa cho)',
            ),
        ],
    },
    exercises: [
        choice(
            'f3-1',
            t(
                'I never cut my own hair. I always ___ at the shop near my school.',
                'Mình không bao giờ tự cắt tóc. Mình luôn cắt ở tiệm gần trường.',
            ),
            ['have it cut', 'have cut it', 'am cut it'],
            0,
            'Người khác cắt cho mình: have + it + V3. "Have cut it" là mình đã tự cắt.',
        ),
        choice(
            'f3-2',
            t(
                '"Mrs. Cuc had her glasses repaired." Who repaired them?',
                '"Bà Cúc đem kính đi sửa." Ai sửa kính?',
            ),
            ['Mrs. Cuc', 'somebody else', 'nobody'],
            1,
            'Had + món đồ + V3 là nhờ người khác làm, nên không phải bà Cúc sửa.',
        ),
        choice(
            'f3-3',
            t(
                'Vinh changed the roll with his own hands. Which one is right?',
                'Vinh tự tay thay cuộn giấy. Câu nào đúng?',
            ),
            [
                'Vinh had the roll changed.',
                'The roll changed Vinh.',
                'Vinh changed the roll.',
            ],
            2,
            'Tự làm thì dùng câu thường. "Had the roll changed" là nhờ người khác thay.',
        ),
        tiles(
            'f3-4',
            t(
                'Somebody repaired the roof for us last month.',
                'Tháng trước có người sửa mái nhà cho chúng ta.',
            ),
            ['we', 'had the roof', 'repaired', 'last month'],
            'Món đồ (the roof) đứng giữa had và V3. "Last month" đứng đầu hay cuối đều được.',
            { also: [['last month', 'we', 'had the roof', 'repaired']] },
        ),
        gap(
            'f3-5',
            t(
                "We're going to have our gate ___. (paint)",
                'Chúng ta sắp nhờ sơn cái cổng.',
            ),
            ['painted'],
            ['paint', 'painting', 'painted', 'to paint'],
            'Have + món đồ + V3: cái cổng được sơn, nên là painted.',
            'A man is going to paint our gate for us.',
        ),
        match(
            'f3-6a',
            'My phone screen is broken.',
            'Màn hình điện thoại của mình bị vỡ.',
            WILL,
            ["I'll have it repaired."],
            'Một cái màn hình (it) bị vỡ thì đem đi sửa: repaired.',
        ),
        match(
            'f3-6b',
            'My hair is too long.',
            'Tóc mình dài quá.',
            WILL,
            ["I'll have it cut."],
            'Tóc dài thì đi cắt. Hair là không đếm được nên dùng it.',
        ),
        match(
            'f3-6c',
            'I want these photos on my wall.',
            'Mình muốn treo mấy tấm ảnh này lên tường.',
            WILL,
            ["I'll have them printed."],
            'These photos là nhiều tấm nên dùng them. Muốn treo lên thì phải đem in.',
        ),
        choice(
            'f3-7',
            t(
                'Put it right: "I had my bike was washed yesterday."',
                'Sửa lại cho đúng: Hôm qua mình đem xe đi rửa.',
            ),
            ['washed', 'washes', 'to washed'],
            0,
            'Had + món đồ + V3, không thêm was: I had my bike washed.',
        ),
    ],
    words: [
        t('repair', 'sửa'),
        t('pipe', 'ống'),
        t('wheel', 'bánh xe'),
        t('roof', 'mái nhà'),
        t('oil', 'tra dầu'),
        t('remove', 'tháo ra'),
        t('measure', 'đo'),
        t('pressure', 'áp suất'),
    ],
};
