/** In the middle of something at a time in the future, and about to do it now. */
import { choice, gap, t, tiles, type Lesson } from '../../data/lesson';
import { puzzles } from './play-3/data/talk';

export const lesson: Lesson = {
    id: 'lesson-3',
    after: 'play-3',
    scene: {
        background: 'tomorrow-station/film-1',
        actors: [{ who: 'thu', pose: 'proud', x: 0.64, y: 0.98, size: 0.7 }],
        bu: { x: 0.34, y: 0.96, size: 0.33 },
    },
    lines: [
        {
            who: 'bu',
            en: 'What will you be doing at half past eight?',
            vi: puzzles.ngan.meaning,
        },
    ],
    rule: {
        text: [
            'Đang giữa chừng một việc vào một lúc ở tương lai: “will be” + V-ing.',
            'Sắp làm ngay bây giờ: “be about to” + động từ.',
        ],
        pair: [
            t("At nine, I'll call you.", 'Chín giờ mình mới bắt đầu gọi.'),
            t("At nine, I'll be working.", 'Chín giờ mình đang làm dở.'),
        ],
    },
    exercises: [
        choice(
            't3-1',
            t(
                "Don't call Thu at nine tomorrow. She ___ to Mr. Ba.",
                'Đừng gọi Thu lúc chín giờ mai. Lúc đó bạn ấy đang nói chuyện với chú Ba.',
            ),
            ['talked', 'has talked', 'will be talking'],
            2,
            'Chín giờ mai đang nói dở: “will be” + V-ing.',
        ),
        choice(
            't3-2',
            t(
                "Thu: “I'll be studying from eight to nine tonight.” What about 8:30?",
                'Thu: “Tối nay từ tám giờ tới chín giờ mình sẽ đang học.” Lúc 8:30 thì sao?',
            ),
            [
                'She will be in the middle of it.',
                "She won't have started yet.",
                'She will already be in bed.',
            ],
            0,
            '8:30 nằm giữa 8:00 và 9:00, nên lúc đó Thu đang học dở.',
        ),
        tiles(
            't3-3',
            t('Ask where somebody will be at nine.', 'Chín giờ bạn sẽ ở đâu?'),
            ['where', 'will you', 'be', 'at nine?'],
            'Câu hỏi: “will” đứng trước “you”.',
        ),
        choice(
            't3-4',
            t(
                '“The bus is about to leave.” What does it mean?',
                'Câu này nghĩa là gì?',
            ),
            [
                'It left a moment ago.',
                'It will leave in a moment.',
                'It leaves every hour.',
            ],
            1,
            '“about to” là sắp, chưa xảy ra.',
        ),
        gap(
            't3-5',
            t(
                "This time tomorrow, I'll be ___ on a beach. (sit)",
                'Giờ này ngày mai mình sẽ đang ngồi ở bãi biển.',
            ),
            ['sitting'],
            ['sit', 'sitting', 'to sit'],
            '“will be” + V-ing, và “sit” gấp đôi chữ t: “sitting”.',
        ),
        choice(
            't3-6',
            t(
                'Khang: 8:00 to 8:15 fix the speaker, 8:15 to 9:00 clean the studio. What will Khang be doing at 8:45?',
                'Lịch của Khang: 8:00 tới 8:15 sửa loa, 8:15 tới 9:00 dọn phòng thu. Lúc 8:45 Khang đang làm gì?',
            ),
            [
                "He'll be fixing the speaker.",
                "He'll be cleaning the studio.",
                "He'll be sleeping.",
            ],
            1,
            'Tìm 8:45 trong lịch: nằm giữa 8:15 và 9:00, lúc dọn phòng thu.',
        ),
        choice(
            't3-7',
            t(
                'At ten tomorrow, we will working. → At ten tomorrow, we will ___.',
                'Câu này có lỗi. Sửa lại: mười giờ mai bọn mình đang làm việc.',
            ),
            ['be work', 'been working', 'be working'],
            2,
            'Thiếu “be”: “will” + “be” + V-ing.',
        ),
    ],
    words: [
        t('certificate', 'giấy chứng nhận'),
        t('customer', 'khách hàng'),
        t('university', 'đại học'),
        t('course', 'khoá học'),
        t('save money', 'để dành tiền'),
        t('fix', 'sửa'),
        t('market', 'chợ'),
        t('be about to', 'sắp'),
    ],
};
