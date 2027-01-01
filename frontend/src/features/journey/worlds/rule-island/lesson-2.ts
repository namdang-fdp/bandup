/** Lesson 2: what should I do? */
import {
    bu,
    choice,
    gap,
    match,
    t,
    tiles,
    type Lesson,
} from '../../data/lesson';

const advice = [
    'You should drink something warm.',
    "You shouldn't run.",
    'You should turn off the screen.',
];
export const lesson: Lesson = {
    id: 'lesson-2',
    after: 'play-2',
    scene: {
        background: 'rule-island/film-2',
        actors: [{ who: 'yen', pose: 'tired', x: 0.66, y: 0.95, size: 0.56 }],
        bu: { x: 0.43, y: 0.94, size: 0.3 },
    },
    lines: [
        bu('You should rest your ankle.', 'Bạn nên cho cổ chân nghỉ.'),
        bu(
            "You shouldn't play games so late.",
            'Bạn không nên chơi game khuya thế.',
        ),
        bu('You should drink something warm.', 'Cô nên uống gì đó ấm.'),
        bu('May I take this blanket?', 'Cháu lấy cái chăn này được không ạ?'),
        bu(
            'Could you open the door quietly?',
            'Bạn mở cửa khẽ giúp mình được không?',
        ),
        bu(
            'Could you quietly open the door?',
            'Bạn mở cửa khẽ giúp mình được không?',
        ),
    ],
    rule: {
        text: [
            "Khuyên: “should”, “shouldn't” + động từ nguyên mẫu. Xin phép: “May I…?” hoặc “Can I…?”. Nhờ lịch sự: “Could you…?”.",
            "“couldn't” là đã không làm được, lúc trước.",
        ],
        pair: [
            t('You should stay in bed.', 'Bạn nên nằm nghỉ. (lời khuyên)'),
            t('You must stay in bed.', 'Bạn phải nằm nghỉ. (bắt buộc)'),
        ],
    },
    exercises: [
        choice(
            'ri2-1',
            t(
                'You look exhausted. You ___ go to bed earlier.',
                'Trông bạn kiệt sức rồi. Bạn nên đi ngủ sớm hơn.',
            ),
            ["shouldn't", 'should', 'should to'],
            1,
            'Đi ngủ sớm là việc nên làm: “should”, và sau nó không có “to”.',
        ),
        choice(
            'ri2-2',
            t('Bao should ___ a doctor.', 'Bảo nên đi khám bác sĩ.'),
            ['see', 'to see', 'sees'],
            0,
            'Sau “should” là động từ nguyên mẫu “see”, kể cả với “he”, “she”.',
        ),
        tiles(
            'ri2-3',
            t(
                'Ask politely: open the window, please.',
                'Nhờ lịch sự: mở cửa sổ giúp.',
            ),
            ['could', 'you', 'open', 'the window', 'please'],
            '“Could you” rồi tới động từ. “please” đứng cuối, đầu, hoặc trước động từ đều được.',
            {
                also: [
                    ['could', 'you', 'please', 'open', 'the window'],
                    ['please', 'could', 'you', 'open', 'the window'],
                ],
            },
        ),
        gap(
            'ri2-4',
            t(
                'My ankle hurt yesterday, and I ___ walk.',
                'Hôm qua mình đau cổ chân, không đi được.',
            ),
            ["couldn't"],
            ["can't", "couldn't", "shouldn't to"],
            "“yesterday” là quá khứ, nên dùng “couldn't”, quá khứ của “can't”.",
        ),
        match(
            'ri2-5a',
            'My throat hurts.',
            'Khuyên câu nào?',
            advice,
            [advice[0]],
            '“throat” là cổ họng. Đau họng thì nên uống gì đó ấm.',
        ),
        match(
            'ri2-5b',
            "I've hurt my ankle.",
            'Khuyên câu nào?',
            advice,
            [advice[1]],
            '“ankle” là cổ chân. Đau cổ chân thì không nên chạy.',
        ),
        match(
            'ri2-5c',
            'My eyes hurt after five hours of games.',
            'Khuyên câu nào?',
            advice,
            [advice[2]],
            '“eyes” là mắt. Chơi năm tiếng mỏi mắt thì nên tắt màn hình.',
        ),
        tiles(
            'ri2-6',
            t(
                'Ask for permission to sit here.',
                'Xin phép: em ngồi đây được không?',
            ),
            ['may', 'I', 'sit', 'here'],
            '“May I” + động từ nguyên mẫu “sit”, không có “to”.',
            { extra: ['to sit'] },
        ),
        choice(
            'ri2-7',
            t('“May I come in?”', '“Em vào được không ạ?”'),
            ['Yes, of course.', 'Yes, you should.', 'Yes, I may.'],
            0,
            'Cho phép thì nói “Yes, of course” hoặc “Yes, you may”. “you should” là lời khuyên.',
        ),
    ],
    words: [
        t('ankle', 'cổ chân'),
        t('headache', 'đau đầu'),
        t('throat', 'cổ họng'),
        t('hurt', 'đau, làm đau'),
        t('advice', 'lời khuyên'),
        t('exhausted', 'kiệt sức'),
        t('worried', 'lo lắng'),
        t('rest', 'nghỉ ngơi'),
    ],
};
