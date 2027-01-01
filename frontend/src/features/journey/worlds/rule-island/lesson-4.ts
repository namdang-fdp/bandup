/** Lesson 4: both, either, neither. */
import { bu, choice, t, tiles, type Lesson } from '../../data/lesson';

export const lesson: Lesson = {
    id: 'lesson-4',
    after: 'play-4',
    scene: {
        background: 'rule-island/film-4',
        actors: [{ who: 'kien', pose: 'happy', x: 0.66, y: 0.96, size: 0.5 }],
        bu: { x: 0.36, y: 0.95, size: 0.28 },
    },
    lines: [
        {
            who: 'kien',
            en: 'Neither door is safe. Use the window.',
            vi: 'Cả hai cửa đều không an toàn. Đi cửa sổ.',
            pose: 'nervous',
        },
        bu('Both switches are on.', 'Cả hai công tắc đều bật rồi.'),
        bu('Neither key fits the lock.', 'Không chìa nào vừa ổ khoá.'),
        bu("I can't hear either of them.", 'Cháu không nghe được cái nào cả.'),
    ],
    rule: {
        text: [
            'Có hai thứ: “both” là cả hai (danh từ số nhiều), “either” là cái nào trong hai cũng được, “neither” là không cái nào (danh từ số ít).',
            'Trong câu đã có “not” thì dùng “either”, không dùng “neither”.',
        ],
        pair: [
            t('Both doors are open.', 'Cả hai cửa đều mở.'),
            t('Neither door is open.', 'Không cửa nào mở.'),
        ],
    },
    exercises: [
        choice(
            'ri4-1',
            t(
                "___ shops are open, so let's visit the first one, then the second one.",
                'Cả hai tiệm đều mở, mình ghé tiệm thứ nhất rồi tiệm thứ hai nhé.',
            ),
            ['Neither', 'Both', 'Either'],
            1,
            'Đi cả hai tiệm, và “shops are” là số nhiều: “Both”.',
        ),
        choice(
            'ri4-2',
            t(
                "___ key works. We can't get in!",
                'Không chìa nào dùng được. Mình không vào được!',
            ),
            ['Both', 'Either', 'Neither'],
            2,
            'Không vào được, tức là không chìa nào dùng được: “Neither key works”.',
        ),
        choice(
            'ri4-3',
            t(
                '“Tea or coffee?” “___ is fine. I like them both.”',
                '“Trà hay cà phê?” “Cái nào cũng được. Mình thích cả hai.”',
            ),
            ['Either', 'Neither', 'Both'],
            0,
            'Cái nào cũng được: “Either is fine”. “Both” thì phải đi với “are”.',
        ),
        tiles(
            'ri4-4',
            t('The two games are fun.', 'Cả hai trò chơi đều vui.'),
            ['both', 'games', 'are', 'fun'],
            '“Both” + danh từ số nhiều + “are”.',
            { extra: ['game', 'is'] },
        ),
        choice(
            'ri4-5',
            t(
                "I don't like ___ of these two hats.",
                'Mình không thích cái nào trong hai cái mũ này.',
            ),
            ['neither', 'either', 'none'],
            1,
            "Câu đã có “don't” rồi thì dùng “either”.",
        ),
        tiles(
            'ri4-6',
            t(
                'You cannot swim, and I cannot swim.',
                'Cả hai bọn mình đều không biết bơi.',
            ),
            ['neither', 'of us', 'can', 'swim'],
            "“Neither” đã có nghĩa “không” nên dùng “can”, không dùng “can't”.",
            { extra: ["can't"] },
        ),
        {
            ...choice(
                'ri4-7',
                t(
                    'Can you buy a hat there today?',
                    'Hôm nay mua mũ ở đó được không?',
                ),
                ['Được, ở cả hai tiệm', 'Được, ở một tiệm', 'Không'],
                2,
                '“neither of them is open today”: hôm nay không tiệm nào mở.',
            ),
            hear: {
                who: 'kien',
                en: 'Both shops sell hats, but neither of them is open today.',
                vi: 'Cả hai tiệm đều bán mũ, nhưng hôm nay không tiệm nào mở.',
            },
        },
    ],
    words: [
        t('switch', 'công tắc'),
        t('lock', 'ổ khoá'),
        t('noise', 'tiếng ồn'),
        t('horn', 'cái kèn, còi'),
        t('recording', 'bản ghi âm'),
        t('press', 'nhấn'),
        t('safe', 'an toàn'),
        t('tip', 'mẹo, lời khuyên nhỏ'),
    ],
};
