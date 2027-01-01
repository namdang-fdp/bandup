/** What chapter 3 made you use: another past, and being sorry. */
import { choice, gap, t, tiles, type Lesson } from '../../data/lesson';
import { bu } from './kit/lines';

export const lesson: Lesson = {
    id: 'lesson-3',
    after: 'play-3',
    scene: {
        background: 'if-forest/film-3',
        actors: [{ who: 'duy', pose: 'sad', x: 0.64, y: 0.95, size: 0.62 }],
        bu: { x: 0.34, y: 0.93, size: 0.33 },
    },
    lines: [
        bu('I wish I had put out the fire.', 'Ước gì mình đã dập lửa.'),
        bu('I wish I had told somebody.', 'Ước gì mình đã kể cho ai đó.'),
        bu("I wish I hadn't gone home early.", 'Ước gì cô đã không về sớm.'),
        bu(
            "If Duy had put out the fire, the bridge wouldn't have burned.",
            'Nếu Duy đã dập lửa thì cầu đâu có cháy.',
        ),
        bu(
            "The bridge wouldn't have burned if Duy had put out the fire.",
            'Cầu đâu có cháy nếu Duy đã dập lửa.',
        ),
        bu(
            "If Duy hadn't lit a fire, he would have gone home.",
            'Nếu Duy không đốt lửa thì bạn ấy đã đi về.',
        ),
        bu(
            "He would have gone home if Duy hadn't lit a fire.",
            'Bạn ấy đã đi về nếu Duy không đốt lửa.',
        ),
        bu(
            "If the wind hadn't got stronger, the sparks wouldn't have reached the rope.",
            'Nếu gió không mạnh lên thì tàn lửa đã không bay tới dây.',
        ),
        bu(
            "The sparks wouldn't have reached the rope if the wind hadn't got stronger.",
            'Tàn lửa đã không bay tới dây nếu gió không mạnh lên.',
        ),
        bu(
            'If Pip had called Ms. Lam, she would have arrived at half past nine.',
            'Nếu Pip gọi cô Lam thì chín giờ rưỡi cô đã tới.',
        ),
        bu(
            'She would have arrived at half past nine if Pip had called Ms. Lam.',
            'Chín giờ rưỡi cô đã tới nếu Pip gọi cô Lam.',
        ),
    ],
    rule: {
        text: [
            'Tưởng tượng quá khứ khác đi: “If” + “had” + V3, “would have” + V3.',
            '“I wish” + “had” + V3 là tiếc một chuyện đã rồi.',
        ],
        pair: [
            t(
                'I wish I had a camera.',
                'Ước gì mình có máy ảnh. (bây giờ không có)',
            ),
            t(
                'I wish I had brought my camera.',
                'Ước gì mình đã mang máy ảnh. (lúc đó không mang)',
            ),
        ],
    },
    exercises: [
        choice(
            'if3-1',
            t(
                'If Duy had put out the fire, the bridge ___ last night.',
                'Nếu Duy đã dập lửa thì đêm qua cầu đâu có cháy.',
            ),
            ["didn't burn", "wouldn't burn", "wouldn't have burned"],
            2,
            'Chuyện đêm qua không xảy ra: “wouldn’t have” + V3.',
        ),
        choice(
            'if3-2',
            t(
                'If Pip ___ Ms. Lam, she would have come.',
                'Nếu Pip đã gọi cô Lam thì cô đã tới.',
            ),
            ['had called', 'has called', 'calls'],
            0,
            'Vế “If” về quá khứ: “had” + V3.',
        ),
        choice(
            'if3-3',
            t(
                '"If I had seen the sign, I wouldn\'t have lit a fire there." What really happened?',
                '“Nếu mình thấy tấm bảng thì mình đã không đốt lửa ở đó.” Chuyện thật là gì?',
            ),
            [
                "He saw the sign, so he didn't light a fire.",
                "He didn't see the sign, and he lit a fire.",
                'He saw the sign, but he lit a fire.',
            ],
            1,
            'Câu này nói ngược với sự thật, cả hai vế.',
        ),
        tiles(
            'if3-4',
            t(
                'Pip told nobody, and is sorry now.',
                'Pip đã không kể ai, và giờ thấy tiếc. Ghép câu Pip nói.',
            ),
            ['I wish', 'I had', 'told', 'somebody'],
            'Tiếc chuyện đã qua: “had” + V3.',
        ),
        gap(
            'if3-5',
            t(
                "If he ___ a coat, he wouldn't have got cold.",
                'Bạn ấy không mang áo khoác nên bị lạnh. Nếu đã mang thì đâu có lạnh.',
            ),
            ['had brought'],
            ['brought', 'had brought', 'has brought'],
            'Chuyện đã qua: “had” rồi tới V3 của “bring”.',
            "He didn't bring a coat, so he got cold.",
        ),
        choice(
            'if3-6',
            t(
                'Ms. Lam went home early, and she is sorry. She says:',
                'Cô Lam đã về sớm và thấy tiếc. Cô nói:',
            ),
            [
                'I wish I had gone home early.',
                "I wish I hadn't gone home early.",
                "I wish I don't go home early.",
            ],
            1,
            'Đã làm mà tiếc thì ước là đã không làm: “hadn’t”.',
        ),
        gap(
            'if3-7',
            t(
                'If I ___, I would have helped you.',
                'Sửa câu sai ở trên: nếu mình đã biết thì mình đã giúp bạn.',
            ),
            ['had known'],
            ['have known', 'had known', 'know'],
            '“Would have” chỉ ở vế sau, không ở vế “If”.',
            'If I would have known, I would have helped you.',
        ),
    ],
    words: [
        t('spark', 'tàn lửa'),
        t('ash', 'tro'),
        t('rope', 'dây thừng'),
        t('wind', 'gió'),
        t('sign', 'bảng báo'),
        t('put out', 'dập tắt'),
        t('light a fire', 'đốt lửa'),
        t('regret', 'tiếc, hối hận'),
    ],
};
