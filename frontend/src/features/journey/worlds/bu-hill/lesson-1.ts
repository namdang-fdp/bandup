/** Lesson 1, Now or always? It follows chapter 1. */
import { choice, gap, match, t, tiles, type Lesson } from '../../data/lesson';
import { said } from './play-1/data/talk';

const WHEN = 'Lúc này, hay luôn vậy?';
const TIMES = ['Lúc này', 'Luôn vậy'];

export const lesson: Lesson = {
    id: 'lesson-1',
    after: 'play-1',
    scene: {
        background: 'bu-hill/film-1',
        actors: [{ who: 'sau', pose: 'laugh', x: 0.62, y: 0.97, size: 0.6 }],
        bu: { x: 0.36, y: 0.96, size: 0.33 },
    },
    lines: [
        {
            who: 'sau',
            en: "I'm only playing it because it's here.",
            vi: 'Nó ở đây thì bà gảy thôi.',
        },
        said.guitar,
    ],
    rule: {
        text: [
            'Việc lặp lại hay luôn đúng thì dùng động từ gốc (hiện tại đơn); việc đang xảy ra ngay lúc này thì dùng “am/is/are” + động từ đuôi “-ing”.',
            'Các từ như “know, want, like, understand” chỉ trạng thái nên không thêm “-ing”.',
        ],
        pair: [
            t('Minh plays the guitar.', 'Minh chơi ghi-ta. (Nghề của anh ấy.)'),
            t(
                'Mrs. Sau is playing the guitar.',
                'Bà Sáu đang chơi ghi-ta. (Chỉ lúc này.)',
            ),
        ],
    },
    exercises: [
        choice(
            'h1-1',
            t(
                'Minh ___ the guitar at weddings every month.',
                'Tháng nào Minh cũng chơi ghi-ta ở đám cưới.',
            ),
            ['play', 'plays', 'is playing'],
            1,
            '“every month” là việc lặp lại nên dùng hiện tại đơn; Minh là một người nên thêm -s: “plays”.',
        ),
        choice(
            'h1-2',
            t(
                'Look! The cat ___ on the wall.',
                'Nhìn kìa! Con mèo đang đi trên tường.',
            ),
            ['walks', 'walk', 'is walking'],
            2,
            '“Look!” nghĩa là việc đang xảy ra trước mắt: “is walking”.',
        ),
        match(
            'h1-3',
            'Now or always? “I get up at six.”',
            WHEN,
            TIMES,
            ['Luôn vậy'],
            '“get up” là động từ gốc, không có “am … -ing”: ngày nào cũng dậy lúc sáu giờ.',
        ),
        match(
            'h1-4',
            "Now or always? “It's ringing!”",
            WHEN,
            TIMES,
            ['Lúc này'],
            '“It’s ringing” có “is” + “-ing”: đồng hồ đang kêu ngay lúc này.',
        ),
        match(
            'h1-5',
            'Now or always? “She cooks rice for the street.”',
            WHEN,
            TIMES,
            ['Luôn vậy'],
            '“cooks” là hiện tại đơn: bà nấu xôi cho cả xóm, ngày nào cũng vậy.',
        ),
        match(
            'h1-6',
            "Now or always? “He's wearing a small helmet.”",
            WHEN,
            TIMES,
            ['Lúc này'],
            '“He’s wearing” có “is” + “-ing”: cái mũ đang ở trên đầu anh ấy lúc này.',
        ),
        gap(
            'h1-7',
            t(
                "Linh can't talk now. She ___ her fish.",
                'Giờ Linh không nói chuyện được. Linh đang cho cá ăn.',
            ),
            ['is feeding', "'s feeding"],
            ['feeds', 'is feeding', 'feed'],
            '“now” cho biết đây là việc đang làm: “is feeding”.',
        ),
        choice(
            'h1-8',
            t('Kiki ___ the question.', 'Kiki không hiểu câu hỏi.'),
            ["isn't understanding", "doesn't understand", "don't understand"],
            1,
            '“understand” chỉ trạng thái, không dùng với “-ing”; Kiki là một nên dùng “doesn’t”.',
        ),
        tiles(
            'h1-9',
            t(
                'Linh sees her helmet on Minh and asks him right away.',
                'Linh thấy Minh đội mũ của mình và hỏi ngay.',
            ),
            ['Are', 'you', 'wearing', 'my helmet?'],
            'Hỏi việc đang xảy ra thì “are” đứng trước “you”, rồi tới “wearing”.',
        ),
        tiles(
            'h1-10',
            t(
                'Say where Mrs. Sau usually eats, and what is different today.',
                'Bà thường ăn ở nhà, nhưng hôm nay bà đang ăn cùng cả xóm.',
            ),
            [
                'She',
                'usually eats',
                'at home,',
                'but today',
                "she's eating",
                'with us.',
            ],
            '“usually” đi với thói quen (“eats”), “today” đi với việc đang khác thường (“she’s eating”).',
        ),
    ],
    words: [
        t('neighbour', 'hàng xóm'),
        t('noon', 'giữa trưa'),
        t('midnight', 'nửa đêm'),
        t('helmet', 'mũ bảo hiểm'),
        t('shelf', 'cái kệ'),
        t('ring', 'kêu, reo'),
        t('usually', 'thường'),
        t('wedding', 'đám cưới'),
    ],
};
