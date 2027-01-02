/** Six little words that join two halves: what follows them, and what they say. */
import { choice, match, t, tiles, type Lesson } from '../../data/lesson';
import { wires } from './play-2/data/talk';

const HALVES = [
    'help students before the exam.',
    'the owner is getting married.',
    'nobody will have to wait long.',
];

export const lesson: Lesson = {
    id: 'lesson-2',
    after: 'play-2',
    scene: {
        background: 'tomorrow-station/film-4',
        actors: [{ who: 'ngan', pose: 'calm', x: 0.64, y: 0.98, size: 0.7 }],
        bu: { x: 0.34, y: 0.96, size: 0.33 },
    },
    lines: [wires.although.line],
    rule: {
        text: [
            '“because” + lý do, “so” + kết quả, “in order to” + động từ là mục đích.',
            'Trái với điều mong đợi: “although” + câu, “despite” + danh từ, “However,” mở đầu câu mới. Đã có “although” thì không thêm “but”.',
        ],
        pair: [
            t(
                'Although it was cold, we swam.',
                'Tuy trời lạnh, bọn mình vẫn bơi.',
            ),
            t('Despite the cold, we swam.', 'Dù trời lạnh, bọn mình vẫn bơi.'),
        ],
    },
    exercises: [
        choice(
            't2-1',
            t(
                'The exam starts at eight, ___ students should arrive at half past seven.',
                'Tám giờ thi, nên học sinh nên tới lúc bảy rưỡi.',
            ),
            ['although', 'despite', 'so'],
            2,
            'Vế sau là kết quả của việc tám giờ thi: dùng “so”.',
        ),
        choice(
            't2-2',
            t(
                '___ the traffic, the bus will arrive on time.',
                'Dù đường đông, xe vẫn tới đúng giờ.',
            ),
            ['Although', 'Despite', 'However'],
            1,
            'Sau chỗ trống chỉ có danh từ “the traffic”: dùng “Despite”.',
        ),
        choice(
            't2-3',
            t(
                '___ it will be cold, the race will take place.',
                'Tuy trời sẽ lạnh, cuộc đua vẫn diễn ra.',
            ),
            ['Although', 'Despite', 'But'],
            0,
            'Sau chỗ trống là một câu đủ “it will be cold”: dùng “Although”.',
        ),
        choice(
            't2-4',
            t(
                'Thu is practising tonight ___ do well tomorrow.',
                'Tối nay Thu tập để mai làm tốt.',
            ),
            ['because', 'in order to', 'so'],
            1,
            'Sau chỗ trống là động từ nguyên mẫu “do”, chỉ mục đích: dùng “in order to”.',
        ),
        match(
            't2-5a',
            'The shop will be closed because',
            'Tiệm sẽ đóng cửa vì sao?',
            HALVES,
            [HALVES[1]],
            '“because” cần lý do đóng cửa: chủ tiệm cưới. Hỏi: lý do, mục đích hay điều bất ngờ?',
        ),
        match(
            't2-5b',
            'The shop will open early in order to',
            'Tiệm sẽ mở sớm để làm gì?',
            HALVES,
            [HALVES[0]],
            '“in order to” cần một động từ chỉ mục đích: “help”. Hỏi: lý do, mục đích hay điều bất ngờ?',
        ),
        match(
            't2-5c',
            'The shop will be very busy. However,',
            'Tiệm sẽ rất đông. Tuy nhiên thì sao?',
            HALVES,
            [HALVES[2]],
            '“However,” cần điều bất ngờ: đông mà không ai phải đợi lâu. Hỏi: lý do, mục đích hay điều bất ngờ?',
        ),
        tiles(
            't2-6',
            t(
                'It was late. They kept working.',
                'Tuy đã trễ, họ vẫn làm tiếp.',
            ),
            ['although', 'it was late', 'they kept working'],
            '“Although” đi liền với điều cản trở: trời đã trễ.',
            { also: [['they kept working', 'although', 'it was late']] },
        ),
        choice(
            't2-7',
            t(
                'Although it was raining, but we went out. → Although it was raining, ___ out.',
                'Câu này có lỗi. Sửa lại: tuy trời mưa, bọn mình vẫn ra ngoài.',
            ),
            ['we went', 'so we went', 'however we went'],
            0,
            'Có “although” rồi thì không dùng “but”, cũng không thêm từ nối nào khác.',
        ),
    ],
    words: [
        t('exam', 'kỳ thi'),
        t('library', 'thư viện'),
        t('apply for', 'nộp đơn xin'),
        t('take place', 'diễn ra'),
        t('on time', 'đúng giờ'),
        t('traffic', 'giao thông'),
        t('join', 'nối'),
        t('practise', 'luyện tập'),
    ],
};
