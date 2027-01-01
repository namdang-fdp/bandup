/** What chapter 4 made you use: the right kind of "If", and the story of a choice. */
import { choice, match, t, tiles, type Lesson } from '../../data/lesson';
import { bu, duy } from './kit/lines';

const kinds = [
    'Không thật, bây giờ',
    'Không thật, đã qua',
    'Vẫn có thể xảy ra',
];

export const lesson: Lesson = {
    id: 'lesson-4',
    after: 'play-4',
    scene: {
        background: 'if-forest/boss',
        actors: [{ who: 'duy', pose: 'happy', x: 0.66, y: 0.96, size: 0.5 }],
        bu: { x: 0.34, y: 0.96, size: 0.32 },
    },
    lines: [
        duy(
            'If he had crossed the mud, he would have left footprints.',
            'Nếu nó băng qua bùn thì đã để lại dấu chân.',
        ),
        bu(
            "If I don't find all the pieces, I won't know who sent them.",
            'Không tìm đủ thì mình không biết ai đã gửi chúng.',
        ),
        bu(
            "I won't forget you. If you hadn't helped me, I would still be at the stream.",
            'Mình không quên đâu. Không có bạn giúp thì giờ mình vẫn còn ở suối.',
        ),
        bu(
            'If I had a hundred friends, I would still want a friend like you.',
            'Có một trăm bạn thì mình vẫn muốn có người bạn như bạn.',
        ),
        bu(
            "If you write to me, I'll come back.",
            'Viết thư cho mình thì mình sẽ quay lại.',
        ),
    ],
    rule: {
        text: [
            'Hỏi hai điều trước khi chọn: chuyện có thật sự xảy ra được không, và là bây giờ hay đã qua.',
            'Đã qua mà không thật thì “had” + V3 và “would have” + V3; nếu kết quả là của bây giờ thì vế sau chỉ dùng “would”.',
        ],
        pair: [
            t(
                "If I see him, I'll tell him.",
                'Gặp bạn ấy thì mình sẽ nói. (có thể gặp)',
            ),
            t(
                'If I had seen him, I would have told him.',
                'Nếu gặp bạn ấy thì mình đã nói rồi. (đã không gặp)',
            ),
        ],
    },
    exercises: [
        match(
            'if4-1a',
            "If it stops raining, we'll go out.",
            'Mưa tạnh thì tụi mình đi chơi. Chuyện này thuộc loại nào?',
            kinds,
            [kinds[2]],
            'Sau “If” là hiện tại (“stops”), vế sau có “will”: vẫn có thể xảy ra.',
        ),
        match(
            'if4-1b',
            "If I were taller, I'd play basketball.",
            'Nếu cao hơn thì mình chơi bóng rổ. Chuyện này thuộc loại nào?',
            kinds,
            [kinds[0]],
            'Sau “If” là quá khứ (“were”), vế sau có “would”: không thật, bây giờ.',
        ),
        match(
            'if4-1c',
            'If I had left earlier, I would have caught the bus.',
            'Nếu đi sớm hơn thì mình đã kịp xe buýt. Chuyện này thuộc loại nào?',
            kinds,
            [kinds[1]],
            'Sau “If” là “had” + V3: không thật, đã qua. Thật ra đã lỡ xe.',
        ),
        choice(
            'if4-2',
            t(
                "If he had used the bridge, the bell would have rung. The bell didn't ring. So...",
                'Nếu nó qua cầu thì chuông đã kêu. Mà chuông không kêu. Vậy…',
            ),
            [
                'he used the bridge.',
                "he didn't use the bridge.",
                'he will use the bridge.',
            ],
            1,
            'Chuông không kêu, vậy vế “If” không xảy ra.',
        ),
        choice(
            'if4-3',
            t(
                "If I ___ you, I'd go under the log.",
                'Mình mà là bạn thì mình chui dưới khúc gỗ.',
            ),
            ['am', 'were', 'will be'],
            1,
            'Lời khuyên: “If I were you, I’d…”.',
        ),
        choice(
            'if4-4',
            t(
                'Quick! If you turn right, you ___ him.',
                'Nhanh lên! Rẽ phải là mất dấu nó đó.',
            ),
            ['lost', "'ll lose", 'would have lost'],
            1,
            'Chuyện sắp xảy ra thật: “will”.',
        ),
        tiles(
            'if4-5',
            t(
                'Put the story of a choice in order.',
                'Xếp bốn câu thành câu chuyện về một lựa chọn.',
            ),
            [
                'Last year I had to choose between two schools.',
                'One was near my house, and the other was across the river.',
                'In the end, I chose the one near my house.',
                'If I had chosen the other one, I would have spent two hours on the bus every day.',
            ],
            'Bắt đầu bằng chuyện phải chọn, kết bằng chuyện đã không xảy ra.',
        ),
        {
            id: 'if4-6',
            type: 'speak',
            prompt: t(
                '"I had to choose between two jobs." Which sentence goes on?',
                '“Mình phải chọn giữa hai công việc.” Câu nào kể tiếp được? Đọc to, hoặc bấm vào nó.',
            ),
            options: [
                'In the end, I chose the one near my house.',
                'In the end, I will think about it.',
                'In the end, the office is big.',
            ],
            answer: 0,
            why: '“In the end” kể kết quả của một chuyện đã qua: “chose”.',
        },
    ],
    words: [
        t('choose between', 'chọn giữa'),
        t('decide', 'quyết định'),
        t('in the end', 'cuối cùng'),
        t('footprint', 'dấu chân'),
        t('log', 'khúc gỗ'),
        t('climb', 'trèo'),
        t('mud', 'bùn'),
        t('make sense', 'hợp lý'),
    ],
};
