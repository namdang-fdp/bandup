/** After chapter 1: what was going on when something else happened. */
import {
    bu,
    choice,
    gap,
    match,
    t,
    tiles,
    type Lesson,
} from '../../data/lesson';

const KINDS = ['Việc dài', 'Việc ngắn'];

export const lesson: Lesson = {
    id: 'lesson-1',
    after: 'play-1',
    scene: {
        background: 'time-train/film-3',
        actors: [{ who: 'an', pose: 'worried', x: 0.66, y: 0.98, size: 0.6 }],
        bu: { x: 0.32, y: 0.97, size: 0.32 },
    },
    lines: [
        {
            who: 'an',
            pose: 'worried',
            en: 'I was feeding my turtle when the lights went out.',
            vi: 'Mình đang cho rùa ăn thì đèn tắt.',
        },
        // What Bu asked in the tunnel. The chapter keeps the ones you built, in these words.
        bu(
            'What were you doing when the lights went out?',
            'Bạn đang làm gì lúc đèn tắt?',
        ),
        bu(
            'When the lights went out what were you doing?',
            'Lúc đèn tắt bạn đang làm gì?',
        ),
        bu(
            'Did you hear anything in the dark?',
            'Chị có nghe thấy gì trong bóng tối không?',
        ),
        bu(
            'In the dark did you hear anything?',
            'Trong bóng tối chị có nghe thấy gì không?',
        ),
        bu('Did you hear anything?', 'Chị có nghe thấy gì không?'),
        bu('What woke you up?', 'Cái gì làm anh tỉnh giấc?'),
        bu(
            'Where were you standing at that moment?',
            'Lúc đó chú đang đứng ở đâu?',
        ),
        bu(
            'At that moment where were you standing?',
            'Vào lúc đó chú đang đứng ở đâu?',
        ),
        bu('Where were you standing?', 'Chú đang đứng ở đâu?'),
    ],
    rule: {
        text: [
            'Việc dài đang làm dở dùng was/were + V-ing; việc ngắn chen ngang dùng quá khứ đơn.',
            '“When” thường đi với việc ngắn, “while” đi với việc dài.',
        ],
        pair: [
            t(
                'What were you doing when the lights went out? I was sleeping.',
                'Lúc đèn tắt bạn đang làm gì? Mình đang ngủ.',
            ),
            t(
                'What did you do when the lights went out? I screamed.',
                'Đèn tắt thì bạn đã làm gì? Mình hét lên.',
            ),
        ],
    },
    exercises: [
        choice(
            'tt1-1',
            t(
                'Khoa ___ when a small light woke him up.',
                'Khoa đang ngủ thì một đốm sáng nhỏ làm anh tỉnh.',
            ),
            ['sleeps', 'was sleeping', 'is sleeping'],
            1,
            'Chuyện đã qua, và anh đang ngủ dở thì đốm sáng chen vào: “was sleeping”.',
        ),
        choice(
            'tt1-2',
            t(
                'While Ms. Vy was carrying the soup, she ___ a click.',
                'Chị Vy đang bưng súp thì nghe một tiếng cạch.',
            ),
            ['heard', 'hears', 'is hearing'],
            0,
            'Tiếng cạch là việc ngắn chen ngang, nên dùng quá khứ đơn: “heard”.',
        ),
        match(
            'tt1-3a',
            'Việc dài hay việc ngắn? “He was checking tickets.”',
            'Chú ấy đang soát vé.',
            KINDS,
            ['Việc dài'],
            '“was checking”: chú đang soát vé dở. Có was + V-ing là việc dài.',
        ),
        match(
            'tt1-3b',
            'Việc dài hay việc ngắn? “She dropped the pot.”',
            'Chị ấy làm rơi cái nồi.',
            KINDS,
            ['Việc ngắn'],
            '“dropped”: làm rơi cái nồi, một cái là xong. Không có was/were + V-ing.',
        ),
        match(
            'tt1-3c',
            'Việc dài hay việc ngắn? “They were looking out of the window.”',
            'Họ đang nhìn ra ngoài cửa sổ.',
            KINDS,
            ['Việc dài'],
            '“were looking”: họ đang nhìn ra cửa sổ dở. Có were + V-ing là việc dài.',
        ),
        match(
            'tt1-3d',
            'Việc dài hay việc ngắn? “The lights went out.”',
            'Đèn tắt.',
            KINDS,
            ['Việc ngắn'],
            '“went out”: đèn tắt, xảy ra trong chớp mắt. Không có was/were + V-ing.',
        ),
        gap(
            'tt1-4',
            t(
                "I didn't ___ anything in the dark.",
                'Mình không nhìn thấy gì trong bóng tối.',
            ),
            ['see', 'notice'],
            ['saw', 'see', 'seeing'],
            'Sau “didn’t” dùng động từ nguyên mẫu: “see”.',
        ),
        tiles(
            'tt1-5',
            t(
                'Ghép câu: Hỏi bạn đang làm gì khi tàu dừng.',
                'Dùng hết các mảnh.',
            ),
            ['what', 'were', 'you', 'doing', 'when', 'the train stopped'],
            'Trong câu hỏi, “were” đứng trước “you”. Tàu dừng là việc ngắn, đi với “when”.',
            {
                also: [
                    [
                        'when',
                        'the train stopped',
                        'what',
                        'were',
                        'you',
                        'doing',
                    ],
                ],
            },
        ),
        tiles(
            'tt1-6',
            t('Ghép câu: Ai đã lấy hai cái kim?', 'Có một mảnh thừa.'),
            ['who', 'took', 'the hands'],
            '“Who” là người làm thì không cần “did”: who + took + the hands.',
            { extra: ['did'] },
        ),
        choice(
            'tt1-7',
            t(
                'We ___ on the platform when the train arrived.',
                'Bọn mình đang đợi ở sân ga thì tàu tới.',
            ),
            ['are waiting', 'wait', 'were waiting'],
            2,
            'Đang đợi dở thì tàu tới, và chuyện đã qua: “were waiting”.',
        ),
    ],
    words: [
        t('carriage', 'toa tàu'),
        t('tunnel', 'đường hầm'),
        t('dining car', 'toa ăn'),
        t('towards', 'về phía'),
        t('click', 'tiếng cạch'),
        t('slip', 'trượt chân'),
        t('scream', 'hét'),
        t('camera', 'máy ảnh'),
    ],
};
