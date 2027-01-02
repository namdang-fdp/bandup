/** Four ways to talk about the future: what you saw, decided, arranged, and read in a timetable. */
import { choice, match, t, tiles, type Lesson } from '../../data/lesson';
import { puzzles } from './play-1/data/talk';
import { bu } from './kit/words';

const KNOWN = [
    "Look at the sky. It's going to rain.",
    "The phone's ringing. I'll get it.",
    "We're having lunch with Ms. Ngan on Friday.",
];

export const lesson: Lesson = {
    id: 'lesson-1',
    after: 'play-1',
    scene: {
        background: 'tomorrow-station/film-2',
        actors: [{ who: 'thu', pose: 'nervous', x: 0.64, y: 0.97, size: 0.66 }],
        bu: { x: 0.36, y: 0.95, size: 0.33 },
    },
    lines: [bu('Those apples are going to fall!', puzzles.apples.meaning)],
    rule: {
        text: [
            'Thấy dấu hiệu hoặc đã định sẵn: “be going to”. Quyết định ngay lúc nói, hứa, đề nghị giúp: “will”.',
            'Đã hẹn với người khác: “am, is, are” + V-ing. Giờ tàu xe, giờ học: hiện tại đơn.',
        ],
        pair: [
            t("I'll help you.", 'Mình sẽ giúp bạn. (vừa quyết định)'),
            t(
                "I'm helping Mr. Ba tomorrow.",
                'Mai mình giúp chú Ba. (đã hẹn rồi)',
            ),
        ],
    },
    exercises: [
        choice(
            't1-1',
            t(
                'Look at those apples! They ___!',
                'Nhìn mấy quả táo kia kìa! Chúng sắp rơi!',
            ),
            ['fell', 'are going to fall', 'fall'],
            1,
            'Thấy dấu hiệu, mà táo chưa rơi: dùng “be going to”.',
        ),
        choice(
            't1-2',
            t(
                'That box looks heavy. I ___ it for you.',
                'Thùng đó trông nặng quá. Để mình bê giúp bạn.',
            ),
            ['carry', 'carried', "'ll carry"],
            2,
            'Đề nghị giúp ngay lúc nói: dùng “will” (’ll).',
        ),
        choice(
            't1-3',
            t(
                "Don't be late tomorrow. The school bus ___ at seven.",
                'Mai đừng trễ nhé. Xe của trường chạy lúc bảy giờ.',
            ),
            ['leaves', 'left', 'leaving'],
            0,
            'Giờ xe chạy theo lịch: dùng hiện tại đơn, “leaves”.',
        ),
        choice(
            't1-4',
            t(
                "Thu: “I'm meeting Mr. Ba at nine tomorrow.” What does she tell you?",
                'Thu nói chín giờ mai bạn ấy gặp chú Ba. Câu này cho biết gì?',
            ),
            [
                'She is talking to him now.',
                'They have already arranged it.',
                'She met him yesterday.',
            ],
            1,
            'V-ing đi với “tomorrow” là cuộc hẹn đã định, không phải việc đang làm lúc này.',
        ),
        tiles(
            't1-5',
            t('Ask a friend about tomorrow.', 'Hỏi bạn xem mai bạn ấy làm gì.'),
            ['What', 'are you', 'doing', 'tomorrow?'],
            'Trong câu hỏi, “are” đứng trước “you”, rồi tới V-ing.',
        ),
        match(
            't1-6a',
            'It is arranged already.',
            'Câu nào nói về việc đã hẹn rồi?',
            KNOWN,
            [KNOWN[2]],
            'Đã hẹn ăn trưa vào thứ Sáu: “are having”. Hỏi: người nói biết từ lúc nào?',
        ),
        match(
            't1-6b',
            'You can see it coming.',
            'Câu nào nói về việc thấy trước dấu hiệu?',
            KNOWN,
            [KNOWN[0]],
            'Nhìn trời là biết sắp mưa: “is going to”. Hỏi: người nói biết từ lúc nào?',
        ),
        match(
            't1-6c',
            'It is decided at this moment.',
            'Câu nào là quyết định ngay lúc nói?',
            KNOWN,
            [KNOWN[1]],
            'Chuông vừa reo mới quyết định nghe máy: “I’ll”. Hỏi: người nói biết từ lúc nào?',
        ),
        choice(
            't1-7',
            t(
                'She will to call you tonight. → She ___ you tonight.',
                'Câu này có lỗi. Sửa lại: tối nay cô ấy sẽ gọi cho bạn.',
            ),
            ['will calling', 'will call', 'wills call'],
            1,
            'Sau “will” là động từ nguyên mẫu, không có “to”, không thêm đuôi.',
        ),
    ],
    words: [
        t('interview', 'phỏng vấn'),
        t('arrange', 'sắp xếp, hẹn'),
        t('leave', 'rời đi'),
        t('carry', 'bê, mang'),
        t('get ready', 'chuẩn bị'),
        t('radio station', 'đài phát thanh'),
        t('breakfast', 'bữa sáng'),
        t('late', 'trễ'),
    ],
};
