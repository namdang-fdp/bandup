/** After chapter 4: telling a journey, with all the times together. */
import type { Text } from '../../data/types';
import { bu, choice, gap, t, tiles, type Lesson } from '../../data/lesson';

/** What Khoa wrote about last Friday. */
const STORY: Text[] = [
    t(
        'I have travelled on this train many times, but last Friday was different.',
        'Mình đã đi chuyến tàu này nhiều lần, nhưng thứ Sáu vừa rồi khác hẳn.',
    ),
    t(
        'I was reading in carriage two when the train suddenly stopped. Nobody told us why.',
        'Mình đang đọc sách ở toa hai thì tàu đột ngột dừng. Không ai nói vì sao.',
    ),
    t(
        'A boy was looking for his turtle under the seats, so I helped him. We found it in the kitchen.',
        'Một cậu bé đang tìm con rùa dưới gầm ghế nên mình giúp. Bọn mình tìm thấy nó trong bếp.',
    ),
    t(
        'It had eaten half a carrot! The boy and I have been friends since that day. Khoa',
        'Nó đã ăn hết nửa củ cà rốt! Mình và cậu bé là bạn từ hôm đó. Khoa',
    ),
];
/** In English alone: the meaning comes when you have understood it yourself. */
const read = {
    ask: 'Khoa kể về chuyến tàu thứ Sáu. Đọc rồi trả lời.',
    from: STORY.map(({ en }) => t(en, 'Nghĩa sẽ có ở câu 4.')),
};

export const lesson: Lesson = {
    id: 'lesson-4',
    after: 'play-4',
    scene: {
        background: 'time-train/film-1',
        actors: [{ who: 'quang', pose: 'happy', x: 0.64, y: 0.98, size: 0.62 }],
        bu: { x: 0.3, y: 0.97, size: 0.32 },
    },
    lines: [
        {
            who: 'quang',
            pose: 'calm',
            en: "Never. I've looked at that picture for thirty years.",
            vi: 'Chưa bao giờ. Chú ngắm bức ảnh đó ba mươi năm rồi.',
        },
        bu(
            'He had opened the clock before the train left.',
            'Chú ấy đã mở đồng hồ trước khi tàu chạy.',
        ),
        bu(
            'Before the train left he had opened the clock.',
            'Trước khi tàu chạy, chú ấy đã mở đồng hồ.',
        ),
        bu('Have you ever seen the sea?', 'Chú đã bao giờ thấy biển chưa?'),
        bu('Have you seen the sea?', 'Chú đã thấy biển chưa?'),
        bu('Why did you take the hands?', 'Sao chú lấy hai cái kim?'),
    ],
    rule: {
        text: [
            'Kể chuyện: nền là was/were + V-ing, từng việc nối nhau là quá khứ đơn, chuyện trước đó nữa là had + V3.',
            'Chuyện còn dính tới bây giờ thì dùng have/has + V3.',
        ],
        pair: [
            t(
                'I have been to Sand Bay.',
                'Mình tới Sand Bay rồi. (Giờ biết nơi đó.)',
            ),
            t('I went to Sand Bay in May.', 'Hồi tháng Năm mình đi Sand Bay.'),
        ],
    },
    exercises: [
        {
            ...choice(
                'tt4-1',
                t(
                    'What was Khoa doing when the train stopped?',
                    'Khoa đang làm gì khi tàu dừng?',
                ),
                [
                    'He was reading.',
                    'He was looking for a turtle.',
                    'He was eating.',
                ],
                0,
                'Xem câu có “when the train suddenly stopped”: lúc đó Khoa đang đọc sách.',
            ),
            read,
        },
        {
            ...choice(
                'tt4-2',
                t(
                    'What had the turtle done before they found it?',
                    'Con rùa đã làm gì trước khi họ tìm thấy nó?',
                ),
                [
                    'It had stopped the train.',
                    'It had eaten some carrot.',
                    'It had gone under the seats with the boy.',
                ],
                1,
                'Xem câu có “had eaten”: nó đã ăn nửa củ cà rốt rồi họ mới tìm thấy.',
            ),
            read,
        },
        {
            ...choice(
                'tt4-3',
                t(
                    "Was last Friday Khoa's first trip on this train?",
                    'Thứ Sáu vừa rồi có phải lần đầu Khoa đi tàu này không?',
                ),
                [
                    'Yes, it was.',
                    'No, he had been on it before.',
                    "The text doesn't say.",
                ],
                1,
                '“many times” là nhiều lần, nên trước đó Khoa đã đi rồi.',
            ),
            read,
        },
        {
            ...choice(
                'tt4-4',
                t(
                    'The boy ___ his turtle last Friday.',
                    'Thứ Sáu vừa rồi cậu bé lạc mất con rùa.',
                ),
                ['has lost', 'was losing', 'lost'],
                2,
                '“last Friday” là lúc đã rõ trong quá khứ, nên dùng quá khứ đơn: “lost”.',
            ),
            read: { ask: 'Giờ thì xem nghĩa cả bài.', from: STORY },
        },
        tiles(
            'tt4-5',
            t(
                'Ghép câu: Trong lúc tìm con rùa, mình thấy một cái vé.',
                'Dùng hết các mảnh.',
            ),
            [
                'while',
                'we were looking',
                'for the turtle',
                'I found',
                'a ticket',
            ],
            'Việc dài “were looking” đi với “while”, việc ngắn “found” chen vào.',
            {
                also: [
                    [
                        'I found',
                        'a ticket',
                        'while',
                        'we were looking',
                        'for the turtle',
                    ],
                ],
            },
        ),
        gap(
            'tt4-6',
            t(
                'Khoa and the boy ___ friends since last Friday.',
                'Khoa và cậu bé là bạn từ thứ Sáu vừa rồi.',
            ),
            ['have been', "'ve been"],
            ['are', 'have been', 'were'],
            '“since” kéo dài từ thứ Sáu tới bây giờ, nên dùng “have been”.',
        ),
        choice(
            'tt4-7',
            t(
                '“Have you ever missed a train?”',
                '“Bạn đã bao giờ lỡ tàu chưa?”',
            ),
            [
                'Yes, I have. I missed one last year.',
                'Yes, I did. I have missed one last year.',
                'Yes, I miss a train.',
            ],
            0,
            'Hỏi “have” thì đáp “have”. Có “last year” thì dùng quá khứ đơn: “missed”.',
        ),
    ],
    words: [
        t('trip', 'chuyến đi'),
        t('passenger', 'hành khách'),
        t('bridge', 'cây cầu'),
        t('spill', 'làm đổ'),
        t('roof', 'nóc'),
        t('ladder', 'cái thang'),
        t('turn around', 'quay đầu'),
        t('beach', 'bãi biển'),
    ],
};
