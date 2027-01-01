/** Lesson 4: the same idea in other words. */
import { choice, gap, match, t, type Lesson } from '../../data/lesson';
import { builtLines } from './kit/lesson';
import { talks } from './play-4/data';

const VERBS = ['build', 'fix', 'find out'];
const SAME = ['the same idea', 'a different idea'];
const pair = (one: string, two: string) => `${one} / ${two}`;

export const lesson: Lesson = {
    id: 'lesson-4',
    after: 'play-4',
    scene: {
        background: 'strange-factory/boss',
        actors: [],
        bu: { x: 0.5, y: 0.97, size: 0.34 },
    },
    lines: builtLines(talks),
    rule: {
        text: [
            'Đổi lời mà giữ ý: tìm ai làm, làm gì, lúc nào. Ba điều đó không được đổi.',
            'Đang được làm thì is being hoặc are being + V3.',
        ],
        pair: [
            t(
                'Nobody reads them. = They are never read.',
                'Không ai đọc chúng. = Chúng không bao giờ được đọc. (cùng ý)',
            ),
            t('They read nobody.', 'Chúng không đọc ai cả. (khác hẳn)'),
        ],
    },
    exercises: [
        choice(
            'f4-1',
            t(
                'Which one means the same as "Somebody has locked the door."?',
                'Câu nào cùng ý với "Có người đã khoá cửa."?',
            ),
            [
                'The door is being locked.',
                'The door has been locked.',
                'Somebody has to lock the door.',
            ],
            1,
            'Has locked là xong rồi, nên cửa đã được khoá: has been + V3.',
        ),
        choice(
            'f4-2',
            t(
                'Run! The gate ___ right now!',
                'Chạy đi! Cổng đang được đóng ngay lúc này!',
            ),
            ['is being closed', 'was closed', 'has closed by'],
            0,
            '"Right now" là đang diễn ra: is being + V3.',
        ),
        gap(
            'f4-3',
            t(
                'The boxes will ___ at six. (collect)',
                'Các hộp sẽ được lấy lúc sáu giờ.',
            ),
            ['be collected'],
            ['collect', 'be collecting', 'collected', 'be collected'],
            'Hộp được lấy. Sau will: be + V3.',
            'They will collect the boxes at six.',
        ),
        match(
            'f4-4a',
            'repair',
            'Từ nào cùng nghĩa với repair (sửa)?',
            VERBS,
            ['fix'],
            'Repair và fix đều là sửa một thứ bị hỏng.',
        ),
        match(
            'f4-4b',
            'discover',
            'Từ nào cùng nghĩa với discover (phát hiện)?',
            VERBS,
            ['find out'],
            'Discover và find out đều là biết ra một điều trước đó chưa biết.',
        ),
        match(
            'f4-4c',
            'construct',
            'Từ nào cùng nghĩa với construct (xây dựng)?',
            VERBS,
            ['build'],
            'Construct và build đều là xây: xây nhà, xây cầu, xây trường.',
        ),
        match(
            'f4-5a',
            pair(
                'The fan was invented by a student.',
                'A student invented the fan.',
            ),
            'Hai câu này cùng ý hay khác ý?',
            SAME,
            ['the same idea'],
            'Ai làm? Câu nào cũng là một bạn học sinh phát minh ra cái quạt: cùng ý.',
        ),
        match(
            'f4-5b',
            pair('I had my phone fixed.', 'I fixed my phone myself.'),
            'Hai câu này cùng ý hay khác ý?',
            SAME,
            ['a different idea'],
            'Ai làm? Câu đầu là nhờ người khác sửa, câu sau là tự sửa: khác ý.',
        ),
        match(
            'f4-5c',
            pair(
                'The boxes are never checked.',
                'Nobody ever checks the boxes.',
            ),
            'Hai câu này cùng ý hay khác ý?',
            SAME,
            ['the same idea'],
            'Hộp không bao giờ được kiểm, tức là không ai kiểm hộp: cùng ý.',
        ),
        match(
            'f4-5d',
            pair('The pipe must be repaired.', 'The pipe has been repaired.'),
            'Hai câu này cùng ý hay khác ý?',
            SAME,
            ['a different idea'],
            'Đã làm chưa? Must be là còn phải sửa, has been là đã sửa xong: khác ý.',
        ),
        choice(
            'f4-6',
            t(
                'The label says: "Keep the lid closed while the water is hot." Which one means the same?',
                'Nhãn ghi: "Giữ nắp đóng khi nước còn nóng." Câu nào cùng ý?',
            ),
            [
                'The lid must be opened when the water is hot.',
                'The water must be hot before the lid is closed.',
                "The lid mustn't be opened while the water is hot.",
            ],
            2,
            "Giữ cho đóng (keep closed) là không được mở: mustn't be opened.",
        ),
    ],
    words: [
        t('collect', 'tới lấy'),
        t('discover', 'phát hiện'),
        t('construct', 'xây dựng'),
        t('fix', 'sửa'),
        t('belt', 'băng chuyền'),
        t('villager', 'dân làng'),
        t('gate', 'cổng'),
        t('thank', 'cảm ơn'),
    ],
};
