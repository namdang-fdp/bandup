/** Lesson 1: who does it, and who it is done to. */
import { choice, gap, match, t, tiles, type Lesson } from '../../data/lesson';
import { BESIDE, builtLines, FACING } from './kit/lesson';
import { reports } from './play-1/data';

const ENDS = ['an old man in Huế.', 'cloth.', 'reading in bed.'];
const END_WHY =
    '"Made of" đi với chất liệu, "used for" đi với công việc, "invented by" đi với người.';

export const lesson: Lesson = {
    id: 'lesson-1',
    after: 'play-1',
    scene: {
        background: 'strange-factory/film-3',
        actors: [{ who: 'thoa', pose: 'confused', ...FACING }],
        bu: BESIDE,
    },
    lines: builtLines(reports),
    rule: {
        text: [
            'Khi cái được nhắc tới không tự làm mà bị hay được làm: am, is, are + V3; quá khứ thì was, were + V3.',
            'Muốn nói ai làm thì thêm by.',
        ],
        pair: [
            t(
                'The robot packs the box.',
                'Con robot đóng gói cái hộp. (robot làm)',
            ),
            t(
                'The box is packed by the robot.',
                'Cái hộp được đóng gói. (vẫn là robot làm)',
            ),
        ],
    },
    exercises: [
        choice(
            'f1-1',
            t(
                'The lids ___ blue last night.',
                'Tối qua mấy cái nắp bị sơn màu xanh.',
            ),
            ['painted', 'were painted', 'are painting'],
            1,
            'Nắp không tự sơn, và chuyện đã xảy ra tối qua: were + V3.',
        ),
        choice(
            'f1-2',
            t(
                'These days, two hundred bottles ___ here every morning.',
                'Dạo này mỗi sáng có hai trăm bình được làm ở đây.',
            ),
            ['make', 'were made', 'are made'],
            2,
            '"These days", "every morning" là chuyện mỗi ngày, và bình được làm: are + V3.',
        ),
        choice(
            'f1-3',
            t(
                '"The arm was lifted by the box." Who did the lifting?',
                '"Cánh tay được cái hộp nâng lên." Ai nâng?',
            ),
            ['the arm', 'the box', 'nobody'],
            1,
            'Người làm đứng sau by: "by the box", nên cái hộp nâng.',
        ),
        tiles(
            'f1-4',
            t('Say who packs the box.', 'Nói xem ai đóng gói cái hộp.'),
            ['The box', 'is packed', 'by the robot.'],
            'Cái hộp được đóng gói (is packed). Ai làm thì đặt sau cùng, với by.',
        ),
        gap(
            'f1-5',
            t(
                'The floor ___ yesterday. (be, clean)',
                'Hôm qua sàn nhà đã được lau.',
            ),
            ['was cleaned'],
            ['were cleaned', 'was cleaned', 'is cleaned', 'was cleaning'],
            'Sàn nhà là số ít, chuyện hôm qua: was + V3.',
            'Somebody cleaned the floor yesterday.',
        ),
        match(
            'f1-6a',
            'This bag is made of…',
            'Cái túi này được làm bằng…',
            ENDS,
            ['cloth.'],
            END_WHY,
        ),
        match(
            'f1-6b',
            'This lamp is used for…',
            'Cái đèn này được dùng để…',
            ENDS,
            ['reading in bed.'],
            END_WHY,
        ),
        match(
            'f1-6c',
            'This chair was invented by…',
            'Cái ghế này được phát minh bởi…',
            ENDS,
            ['an old man in Huế.'],
            END_WHY,
        ),
        choice(
            'f1-7',
            t(
                'Put it right: "The sandals was packed in a box."',
                'Sửa lại cho đúng: Đôi dép đã được đóng vào hộp.',
            ),
            ['were packed', 'were pack', 'is packed'],
            0,
            'Đôi dép (sandals) là số nhiều nên dùng were, rồi tới V3: packed.',
        ),
    ],
    words: [
        t('lid', 'cái nắp'),
        t('handle', 'tay cầm'),
        t('label', 'nhãn'),
        t('pack', 'đóng gói'),
        t('instructions', 'hướng dẫn'),
        t('invent', 'phát minh'),
        t('string', 'dây buộc'),
        t('be made of', 'làm bằng'),
    ],
};
