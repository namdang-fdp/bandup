/** Lesson 2, Who gets what? It follows chapter 2. */
import { bu, choice, gap, t, tiles, type Lesson } from '../../data/lesson';

export const lesson: Lesson = {
    id: 'lesson-2',
    after: 'play-2',
    scene: {
        background: 'bu-hill/film-3',
        actors: [{ who: 'minh', pose: 'proud', x: 0.62, y: 0.97, size: 0.6 }],
        bu: { x: 0.36, y: 0.96, size: 0.33 },
    },
    lines: [bu('Give Minh the mirror.', 'Đưa gương cho Minh đi bác.')],
    rule: {
        text: [
            'Nói người trước thì không cần “to”: “give Minh the mirror”; nói đồ trước thì thêm “to” (hoặc “for” với “make, buy”): “give the mirror to Minh”.',
            'Khi đồ là “it” hay “them” thì nói đồ trước: “give it to him”.',
        ],
        pair: [
            t(
                'Throw the cat the ball.',
                'Ném cho con mèo quả bóng. (Người nhận nói trước.)',
            ),
            t(
                'Throw the ball to the cat.',
                'Ném quả bóng cho con mèo. (Đồ nói trước, cùng một ý.)',
            ),
        ],
    },
    exercises: [
        choice(
            'h2-1',
            t(
                'Minh is free. Give ___ the mirror.',
                'Minh đang rảnh. Đưa gương cho anh ấy đi.',
            ),
            ['he', 'him', 'his'],
            1,
            'Sau động từ “give” dùng “him”. “he” đứng đầu câu, “his” là “của anh ấy”.',
        ),
        choice(
            'h2-2',
            t(
                "This isn't my pot. It's ___.",
                'Đây không phải nồi của tôi. Nó là của bà ấy.',
            ),
            ['her', 'she', 'hers'],
            2,
            'Đứng một mình, không có danh từ theo sau, nên là “hers”. “her” phải có danh từ: “her pot”.',
        ),
        gap(
            'h2-3',
            t('Pass the eggs ___ me, please.', 'Chuyền trứng cho tôi với.'),
            ['to'],
            ['to', 'at', 'of'],
            'Đồ (“the eggs”) đứng trước thì cần “to” rồi mới tới người.',
        ),
        tiles(
            'h2-4',
            t(
                'Ask Linh to let you all see her fish.',
                'Cho bọn mình xem cá của cậu đi.',
            ),
            ['Show', 'us', 'your fish.'],
            'Không có “to” thì người đứng trước: “show us”, rồi mới tới “your fish”.',
        ),
        choice(
            'h2-5',
            t(
                'Linh is making a cake ___ her friends.',
                'Linh đang làm bánh cho các bạn.',
            ),
            ['for', 'to', 'at'],
            0,
            '“make” đi với “for”: làm cái gì cho ai. “to” đi với “give, pass, show”.',
        ),
        choice(
            'h2-6',
            t(
                '“Where are the eggs?” Choose the natural answer.',
                '“Trứng đâu rồi?” Chọn câu trả lời tự nhiên.',
            ),
            ['Linh has them.', 'Linh has it.', 'Linh has they.'],
            0,
            '“eggs” là nhiều nên dùng “them”. “it” là một món, “they” chỉ đứng đầu câu.',
        ),
        tiles(
            'h2-7',
            t('Warn everybody about the cat!', 'Đừng đưa nó cho con mèo!'),
            ["Don't", 'give', 'it', 'to', 'the cat!'],
            '“it” đứng ngay sau động từ, rồi tới “to” và người nhận.',
        ),
    ],
    words: [
        t('mirror', 'gương'),
        t('label', 'nhãn'),
        t('pass', 'chuyền'),
        t('throw', 'ném'),
        t('heavy', 'nặng'),
        t('carry', 'khiêng, mang'),
        t('feed', 'cho ăn'),
        t('ready', 'sẵn sàng'),
    ],
};
