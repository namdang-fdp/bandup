/** Lesson 4, Questions and short answers. It follows chapter 4. */
import { choice, match, t, tiles, type Lesson } from '../../data/lesson';
import { doors } from './play-4/data/talk';

const WHICH = ['Minh does.', 'At noon.', "He's sleeping."];
export const lesson: Lesson = {
    id: 'lesson-4',
    after: 'play-4',
    scene: {
        background: 'bu-hill/film-1',
        actors: [{ who: 'sau', pose: 'wary', x: 0.62, y: 0.97, size: 0.58 }],
        bu: { x: 0.36, y: 0.96, size: 0.33 },
    },
    lines: [doors.sau.question],
    rule: {
        text: [
            'Nghe đầu câu hỏi: hỏi “do, does” thì đáp “do, does”; hỏi “am, is, are” thì đáp “am, is, are”.',
            '“always, usually, often, never” đứng trước động từ thường, nhưng đứng sau “be”.',
        ],
        pair: [
            t(
                "Does he cook? No, he doesn't.",
                'Anh ấy có nấu ăn không? Không. (Hỏi thói quen.)',
            ),
            t(
                "Is he cooking? No, he isn't.",
                'Anh ấy đang nấu ăn à? Không. (Hỏi lúc này.)',
            ),
        ],
    },
    exercises: [
        choice(
            'h4-1',
            t('Where ___ Linh live?', 'Linh sống ở đâu?'),
            ['do', 'is', 'does'],
            2,
            '“Linh” là một người, động từ thường “live”, nên mượn “does”.',
        ),
        choice(
            'h4-2',
            t('Is it raining?', 'Trời đang mưa à?'),
            ["No, it doesn't.", "No, it isn't.", 'No, it not.'],
            1,
            'Hỏi bằng “Is” thì đáp bằng “isn’t”. “doesn’t” dành cho câu hỏi “Does…?”.',
        ),
        tiles(
            'h4-3',
            t('Ask Linh about her fish.', 'Bạn cho cá ăn bao lâu một lần?'),
            ['How often', 'do', 'you', 'feed', 'your fish?'],
            '“How often” đứng đầu, rồi “do you”, rồi động từ gốc “feed”.',
        ),
        match(
            'h4-4',
            'Who plays the guitar?',
            'Câu nào đáp đúng? Ai chơi ghi-ta?',
            WHICH,
            ['Minh does.'],
            '“Who” hỏi người nào, nên đáp bằng tên người: “Minh does”.',
        ),
        match(
            'h4-5',
            'When does Minh get up?',
            'Câu nào đáp đúng? Minh dậy lúc nào?',
            WHICH,
            ['At noon.'],
            '“When” hỏi lúc nào, nên đáp bằng thời gian: “At noon”, buổi trưa.',
        ),
        match(
            'h4-6',
            "What's Minh doing?",
            'Câu nào đáp đúng? Minh đang làm gì?',
            WHICH,
            ["He's sleeping."],
            '“What’s … doing” hỏi lúc này đang làm gì, nên đáp “He’s sleeping”.',
        ),
        tiles(
            'h4-7',
            t('What does Minh never do?', 'Minh không bao giờ nấu ăn.'),
            ['Minh', 'never', 'cooks.'],
            '“never” đứng trước động từ thường “cooks”. Có “never” rồi thì không thêm “doesn’t”.',
        ),
        choice(
            'h4-8',
            t(
                'Mrs. Sau ___ at home in the evening.',
                'Buổi tối bà Sáu thường ở nhà.',
            ),
            ['is usually', 'usually is being', 'usually are'],
            0,
            'Với “be” thì “usually” đứng sau: “is usually”. Bà Sáu là một người nên dùng “is”.',
        ),
        choice(
            'h4-9',
            t(
                'What do you do on Sunday mornings?',
                'Sáng chủ nhật bạn thường làm gì?',
            ),
            [
                "I'm having breakfast with my friends now.",
                'I usually have breakfast with my friends.',
                'Yes, I do.',
            ],
            1,
            '“What do you do” hỏi thói quen: “I usually have”. “I’m having” là đang ăn lúc này, còn “Yes, I do” đáp cho câu hỏi “Do you…?”.',
        ),
    ],
    words: [
        t('answer', 'trả lời, câu trả lời'),
        t('real', 'thật'),
        t('often', 'thường, hay'),
        t('never', 'không bao giờ'),
        t('understand', 'hiểu'),
        t('sentence', 'câu'),
        t('run after', 'đuổi theo'),
        t('washing line', 'dây phơi đồ'),
    ],
};
