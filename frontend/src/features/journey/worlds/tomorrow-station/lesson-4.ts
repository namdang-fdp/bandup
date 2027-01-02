/** What does the question ask? Only what answers it belongs in the answer. */
import { choice, match, t, tiles, type Lesson } from '../../data/lesson';
import { said } from './play-4/data/talk';

const ANSWERS = [
    "I'm visiting my cousin on Saturday.",
    'I think there will be more trees and fewer cars.',
    "I'd like to live in a new place and learn another language.",
];
const WHEN = 'Xem đề hỏi bao giờ và hỏi điều gì.';

export const lesson: Lesson = {
    id: 'lesson-4',
    after: 'play-4',
    scene: {
        background: 'tomorrow-station/film-2',
        actors: [{ who: 'ngan', pose: 'happy', x: 0.64, y: 0.98, size: 0.7 }],
        bu: { x: 0.34, y: 0.96, size: 0.33 },
    },
    lines: [said.asked],
    rule: {
        text: [
            'Trước khi trả lời, tìm hai thứ trong đề: hỏi về cái gì, và hỏi điều gì (vì sao, sẽ thế nào, định làm gì).',
            'Câu nào không giúp trả lời thì bỏ, dù câu đó hay. Đề mẫu: “Why is a part-time job useful?”',
        ],
        pair: [
            t(
                'Students learn to work with others.',
                'Học sinh học cách làm việc với người khác. (Trả lời đúng đề)',
            ),
            t(
                'My brother has a part-time job.',
                'Anh mình có việc làm thêm. (Cùng chữ, không trả lời)',
            ),
        ],
    },
    exercises: [
        choice(
            't4-1',
            t(
                'What job would you like to do in the future?',
                'Sau này bạn muốn làm nghề gì?',
            ),
            [
                'Nurses wear white in many countries.',
                "I'd like to be a nurse because I enjoy helping people.",
                'My aunt works in a big hospital.',
            ],
            1,
            'Đề hỏi “you” muốn làm gì: “I’d like to be …” mới trả lời đúng.',
        ),
        choice(
            't4-2',
            t(
                '“Why should students read every day?” Which sentence does not answer it?',
                '“Vì sao học sinh nên đọc sách mỗi ngày?” Câu nào lạc đề?',
            ),
            [
                'Reading helps them learn new words.',
                'It is also a good way to relax.',
                "My friend's bag is green.",
                'As a result, they often write better.',
            ],
            2,
            'Bỏ câu về cái túi đi, bài không mất ý nào. Ba câu kia đều nói đọc sách có ích gì.',
        ),
        tiles(
            't4-3',
            t(
                'Put the sentences in order.',
                'Xếp bốn câu thành một đoạn: câu mở, hai kế hoạch, câu kết.',
            ),
            [
                'This summer I have two plans.',
                "First, I'm going to take a cooking course.",
                "After that, I'll look for a job in a café.",
                'I hope both of them will work!',
            ],
            'Câu mở nói chung, rồi “First”, “After that”, rồi câu kết.',
        ),
        choice(
            't4-4',
            t(
                'The course is expensive. ___, it will help me find a good job.',
                'Khoá học đắt. Tuy nhiên, nó sẽ giúp mình tìm được việc tốt.',
            ),
            ['Because', 'However', 'Despite'],
            1,
            'Hai ý trái nhau, mở đầu câu mới: “However,”.',
        ),
        match(
            't4-5a',
            'What will your town be like in ten years?',
            'Mười năm nữa thị trấn của bạn sẽ thế nào?',
            ANSWERS,
            [ANSWERS[1]],
            `“in ten years” hỏi chuyện tương lai xa: “there will be …”. ${WHEN}`,
        ),
        match(
            't4-5b',
            'Why do you want to study abroad?',
            'Vì sao bạn muốn đi du học?',
            ANSWERS,
            [ANSWERS[2]],
            `“Why” hỏi lý do: sống ở nơi mới và học thêm một thứ tiếng. ${WHEN}`,
        ),
        match(
            't4-5c',
            'What are you doing this weekend?',
            'Cuối tuần này bạn làm gì?',
            ANSWERS,
            [ANSWERS[0]],
            `“this weekend” hỏi một cái hẹn đã định: “I’m visiting … on Saturday”. ${WHEN}`,
        ),
        tiles(
            't4-6',
            t(
                'What are you going to do tomorrow, and why?',
                'Ngày mai bạn định làm gì, và vì sao?',
            ),
            [
                "I'm going to visit",
                'my grandmother',
                'because',
                "it's her birthday.",
            ],
            'Đề hỏi hai điều: việc gì ngày mai (“going to”) và vì sao (“because”). “I visited” là quá khứ.',
            { extra: ['I visited'] },
        ),
    ],
    words: [
        t('part-time job', 'việc làm thêm'),
        t('earn', 'kiếm tiền'),
        t('open day', 'ngày hội mở cửa'),
        t('head teacher', 'hiệu trưởng'),
        t('project', 'dự án'),
        t('guide', 'hướng dẫn'),
        t('pass an exam', 'thi đậu'),
        t('paragraph', 'đoạn văn'),
    ],
};
