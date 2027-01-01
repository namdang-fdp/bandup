/** Everything that is said in chapter 4, word for word after the script. */
import type { Line, Text } from '../../../../data/types';
import type { Ask } from '../../place/asks';
import type { Heard } from '../../place/desk';

const line = (
    who: Line['who'],
    en: string,
    vi: string,
    pose?: Line['pose'],
): Line => ({ who, en, vi, pose });
const krrr = line(
    'kien',
    'Krrr... Say that again, over!',
    'Krrr... Nói lại đi, hết!',
);

const radio: Text = { en: 'Mr. Kien, on the radio', vi: 'Chú Kiên qua bộ đàm' };
/** What to do on each floor. Only to be heard, and only while the horn is silent. */
export const calls = [
    {
        id: 'both',
        who: 'kien',
        by: radio,
        en: 'Both switches have to be on.',
        vi: 'Cả hai công tắc phải bật.',
        cover: 'Both',
    },
    {
        id: 'either',
        who: 'kien',
        by: radio,
        en: "Take either rope, but not both. The bridge isn't strong enough for two.",
        vi: 'Lấy dây nào cũng được, nhưng đừng lấy cả hai. Cầu không đủ chắc cho hai dây.',
        cover: 'either',
    },
    {
        id: 'neither',
        who: 'kien',
        by: radio,
        en: 'Neither door is safe. Use the window.',
        vi: 'Cả hai cửa đều không an toàn. Đi cửa sổ.',
        cover: 'Neither',
    },
    {
        id: 'press',
        who: 'kien',
        by: radio,
        en: 'There are two buttons. You have to press both of them at the same time.',
        vi: 'Có hai cái nút. Phải nhấn cả hai cùng lúc.',
        cover: 'both of them',
    },
] as const satisfies readonly Heard[];
export type CallId = (typeof calls)[number]['id'];

export const results: Record<CallId, { right: Text; wrong: Text }> = {
    both: {
        right: {
            en: '“both” is the one and the other: both switches are on.',
            vi: '“both” là cả hai: cái này và cái kia. Bật đủ hai công tắc thì thang mới chạy.',
        },
        wrong: {
            en: 'The light flickered and went out: one is not enough. Listen again (R): how many must be on?',
            vi: 'Đèn chớp rồi tắt: một cái chưa đủ. Nghe lại (R): phải bật mấy công tắc?',
        },
    },
    either: {
        right: {
            en: '“either” is one of the two, and it does not matter which.',
            vi: '“either” là một trong hai, cái nào cũng được. “not both”: đừng lấy cả hai.',
        },
        wrong: {
            en: 'The bridge bends! “not both”: two ropes are too heavy. Bu has put them back. Take one.',
            vi: 'Cầu oằn xuống rồi! “not both” là đừng lấy cả hai. Bu trả lại rồi, chọn một dây thôi.',
        },
    },
    neither: {
        right: {
            en: '“neither” is not this one and not that one either, so Bu took the window.',
            vi: '“neither” là không cái nào: cửa này không, cửa kia cũng không. Nên Bu đi cửa sổ.',
        },
        wrong: {
            en: 'A heap of old horns! “Neither door is safe”: not the one and not the other.',
            vi: 'Một đống kèn cũ đổ ra! “Neither door is safe”: không cửa nào an toàn cả.',
        },
    },
    press: {
        right: {
            en: '“both of them at the same time”: the sheep on one, Bu on the other.',
            vi: '“both of them at the same time” là cả hai cùng lúc: cừu đứng một nút, Bu đứng nút kia.',
        },
        wrong: {
            en: 'The door opened a little and fell shut. One button at a time is not enough: who could help?',
            vi: 'Cửa hé ra rồi đóng lại. Nhấn từng nút thì chưa được: ai đứng giúp nút kia nhỉ?',
        },
    },
};

export const asks = {
    switches: {
        id: 'switches',
        item: {
            en: 'To Mr. Kien, on the radio',
            vi: 'Báo chú Kiên qua bộ đàm',
        },
        why: {
            en: 'He waits below and cannot see you. Tell him that the two switches are done.',
            vi: 'Chú ở dưới nên không thấy. Báo cho chú là hai công tắc đã bật xong.',
        },
        meaning: 'Cả hai công tắc đều bật rồi.',
        end: '.',
        pieces: ['switch', 'are', 'both', 'is', 'on', 'switches'],
        answer: ['both', 'switches', 'are', 'on'],
        page: 0,
        reply: line('kien', 'Good. Go up.', 'Tốt. Lên đi.'),
        right: {
            en: '“Both” goes with two things: switches, are.',
            vi: '“Both” đi với danh từ số nhiều: “switches are”.',
        },
        wrong: [
            {
                is: [
                    'both switch is on',
                    'both switches is on',
                    'both switch are on',
                ],
                line: line(
                    'kien',
                    'Both... is? One or two?',
                    'Cả hai... là một hay hai?',
                ),
                why: {
                    en: '“both” is two, so “switches” and “are”.',
                    vi: '“both” là hai cái, nên phải là “switches” và “are”.',
                },
            },
            {
                is: ['switches are on', 'both are on'],
                free: true,
                line: line(
                    'kien',
                    'How many? And of what?',
                    'Mấy cái? Cái gì cơ?',
                ),
                why: {
                    en: 'Good so far. Say that it is the two of them, and what they are.',
                    vi: 'Câu đúng rồi, nhưng nói cho đủ: cả hai, và cái gì.',
                },
            },
            {
                line: krrr,
                why: {
                    en: '“Both”, then what, then “are”, then “on”.',
                    vi: 'Thứ tự: “Both”, rồi cái gì, rồi “are”, rồi “on”.',
                },
            },
        ],
    },
    keys: {
        id: 'keys',
        item: {
            en: 'To Mr. Kien, on the radio',
            vi: 'Báo chú Kiên qua bộ đàm',
        },
        why: {
            en: 'Two keys hang here, and none turned in the lock. Tell him, so that he knows another way.',
            vi: 'Có hai chìa, mà thử rồi không chìa nào vừa ổ khoá. Báo cho chú để chú chỉ đường khác.',
        },
        meaning: 'Không chìa nào vừa ổ khoá.',
        end: '.',
        pieces: ['the lock', 'neither', 'fit', 'keys', 'key', 'fits'],
        answer: ['neither', 'key', 'fits', 'the lock'],
        page: 1,
        quiet: true,
        reply: calls[2],
        right: {
            en: '“Neither” goes with one thing: key, fits.',
            vi: '“Neither” đi với danh từ số ít: “Neither key fits”.',
        },
        wrong: [
            {
                is: [
                    'neither keys fit the lock',
                    'neither keys fits the lock',
                    'neither key fit the lock',
                ],
                line: line(
                    'kien',
                    'How many keys? Say neither key.',
                    'Mấy chìa cơ? Nói neither key thôi.',
                ),
                why: {
                    en: 'After “neither” comes one thing: key, and then “fits”.',
                    vi: 'Sau “neither” là danh từ số ít “key”, nên động từ là “fits”.',
                },
            },
            {
                is: [
                    'neither key fits',
                    'neither fits the lock',
                    'neither fits',
                ],
                free: true,
                line: line(
                    'kien',
                    'Neither what? Fits what?',
                    'Không cái nào? Vừa cái gì?',
                ),
                why: {
                    en: 'Good so far. He cannot see it: say what does not fit what.',
                    vi: 'Câu đúng rồi, nhưng chú không thấy: nói rõ cái gì không vừa cái gì.',
                },
            },
            {
                is: ['key fits the lock', 'keys fit the lock'],
                line: line('kien', 'Then open it!', 'Vậy thì mở đi!'),
                why: {
                    en: 'That says the opposite. Which word says “not this one, not that one”?',
                    vi: 'Câu này ngược nghĩa: chìa vừa ổ. Chữ nào nói “không cái nào”?',
                },
            },
            {
                line: krrr,
                why: {
                    en: '“Neither”, then one thing, then the verb with “-s”, then where.',
                    vi: 'Thứ tự: “Neither”, danh từ số ít, động từ có “-s”, rồi vào đâu.',
                },
            },
        ],
    },
    mics: {
        id: 'mics',
        item: {
            en: 'To Mr. Kien, on the radio',
            vi: 'Báo chú Kiên qua bộ đàm',
        },
        why: {
            en: 'Two microphones carry the voice of Ms. Yen, but the drums cover both. Tell him that you do not understand a word.',
            vi: 'Hai cái micro truyền giọng cô Yến, mà trống át hết. Báo cho chú là không nghe được cái nào.',
        },
        meaning: 'Cháu không nghe được cái nào cả.',
        end: '.',
        pieces: ['of them', 'hear', 'neither', "can't", 'I', 'either'],
        answer: ['I', "can't", 'hear', 'either', 'of them'],
        page: 2,
        reply: line(
            'kien',
            "There's too much noise. Try the recordings.",
            'Ồn quá. Thử nghe băng ghi âm đi.',
        ),
        right: {
            en: "“can't” already says “not”, so it goes with “either”.",
            vi: "Đã có “can't” là phủ định rồi, nên dùng “either”, không dùng “neither”.",
        },
        wrong: [
            {
                is: ["I can't hear neither of them", "I can't hear neither"],
                line: line(
                    'kien',
                    "You can't hear... none? So you can hear them?",
                    'Không nghe... không cái nào? Vậy là nghe được à?',
                ),
                why: {
                    en: "Two times “not” is one too many: “can't” and “either”.",
                    vi: "Hai lần phủ định là thừa. Có “can't” rồi thì dùng “either”.",
                },
            },
            {
                is: ["I can't hear", "I can't hear either"],
                free: true,
                line: line(
                    'kien',
                    "You can't hear what?",
                    'Không nghe được cái gì?',
                ),
                why: {
                    en: 'Good so far. Say that it is about the two of them.',
                    vi: 'Câu đúng rồi, nhưng thiếu: không nghe được cái nào trong hai cái?',
                },
            },
            {
                line: krrr,
                why: {
                    en: "“I can't hear”, then “either”, then of what.",
                    vi: "Thứ tự: “I can't hear”, rồi “either”, rồi “of them”.",
                },
            },
        ],
    },
} as const satisfies Record<string, Ask>;
export type AskId = keyof typeof asks;

const tape: Text = { en: 'A recording of Ms. Yen', vi: 'Băng ghi âm cô Yến' };
export type TapeId = 'walk' | 'sleep' | 'hands' | 'sit';
/** What Ms. Yen really read. The gap is the word that the island got wrong. */
export const tapes = [
    {
        heard: {
            id: 'walk',
            who: 'yen',
            by: tape,
            en: 'Have dinner early. You should walk afterwards.',
            vi: 'Ăn tối sớm. Sau đó nên đi bộ.',
            cover: 'afterwards',
        },
        words: ['afterwards', 'backwards'],
        meanings: ['sau đó', 'đi lùi'],
        /** Where drum, horn and wind are out of the way. */
        knobs: [0.7, 0.35, 0.5],
        why: {
            en: 'After dinner, “afterwards”: you walk when you have eaten. Nobody has to walk backwards.',
            vi: '“afterwards” là sau đó: ăn tối xong thì đi bộ. Đâu có ai phải đi lùi (backwards).',
        },
    },
    {
        heard: {
            id: 'sleep',
            who: 'yen',
            by: tape,
            en: 'Everybody should get enough sleep.',
            vi: 'Ai cũng nên ngủ đủ.',
            cover: 'sleep',
        },
        words: ['sheep', 'sleep'],
        meanings: ['cừu', 'giấc ngủ'],
        knobs: [0.3, 0.75, 0.6],
        why: {
            en: '“sleep” ends and begins like “sheep”, only the “l” tells them apart.',
            vi: '“sleep” (ngủ) và “sheep” (cừu) chỉ khác một âm “l”. Cô Yến khuyên ngủ đủ.',
        },
    },
    {
        heard: {
            id: 'hands',
            who: 'yen',
            by: tape,
            en: 'You should wash both hands.',
            vi: 'Nên rửa cả hai tay.',
            cover: 'wash',
        },
        words: ['watch', 'wash'],
        meanings: ['nhìn', 'rửa'],
        knobs: [0.55, 0.2, 0.8],
        why: {
            en: '“wash” ends softly, “watch” ends with a little knock. Wash your hands!',
            vi: '“wash” (rửa) kết thúc êm, “watch” (nhìn) có tiếng bật ở cuối. Rửa tay chứ không phải nhìn tay.',
        },
    },
    {
        heard: {
            id: 'sit',
            who: 'yen',
            by: tape,
            en: "You shouldn't sit all day.",
            vi: 'Không nên ngồi cả ngày.',
            cover: 'sit',
        },
        words: ['sit', 'sing'],
        meanings: ['ngồi', 'hát'],
        knobs: [0.8, 0.6, 0.25],
        why: {
            en: '“sit” is short and stops. Singing was never forbidden.',
            vi: '“sit” (ngồi) ngắn và dừng hẳn, “sing” (hát) thì ngân. Đâu có ai cấm hát.',
        },
    },
] as const satisfies readonly {
    heard: Heard;
    words: readonly [string, string];
    meanings: readonly [string, string];
    knobs: readonly [number, number, number];
    why: Text;
}[];
export const wrongWord: Text = {
    en: 'Look down at the square: that is the strange rule again. Compare the two words: where do they differ?',
    vi: 'Nhìn xuống quảng trường kìa: lại thành luật kỳ cục rồi. So hai từ xem khác nhau chỗ nào.',
};

export const said = {
    rule: line(
        'yen',
        "Good morning! You mustn't sing all day!",
        'Chào buổi sáng! Cả ngày không được hát!',
    ),
    angry: line(
        'hanh',
        "No singing? Now I'm really angry.",
        'Không được hát? Giờ thì mình giận thật rồi.',
    ),
    hold: line(
        'kien',
        'Hold on to something when you hear the horn!',
        'Nghe kèn thì bám vào cái gì đó!',
    ),
    sheep: line(
        'bu',
        'Hello, sheep. Would you like to stand here?',
        'Chào cừu. Bạn đứng đây được không?',
    ),
    listen: line(
        'bu',
        'No, listen to the end of the word.',
        'Không, nghe kỹ cuối từ nào.',
    ),
    tips: {
        ...line(
            'bu',
            "They aren't rules. They're health tips!",
            'Đây đâu phải luật. Đây là lời khuyên sức khoẻ!',
        ),
        bu: 'surprise',
    },
    backwards: line(
        'kien',
        "You mean... I didn't have to walk backwards?",
        'Ý cháu là... chú đâu cần phải đi lùi?',
    ),
    drums: line(
        'bu',
        "No, you didn't. Somebody is playing the drums under the loudspeaker.",
        'Không cần ạ. Có người đang đánh trống ngay dưới loa.',
    ),
    hello: line(
        'bu',
        'Hello? Excuse me? Could you stop, please?',
        'Xin chào? Xin lỗi ạ? Ông dừng lại được không ạ?',
    ),
    what: line(
        'noise',
        "WHAT? I CAN'T HEAR YOU!",
        'CÁI GÌ? TA KHÔNG NGHE THẤY!',
        'confused',
    ),
} satisfies Record<string, Line>;

export const notes = {
    blown: {
        en: 'The wind threw Bu back. When the horn draws in its breath, hold E until it is over.',
        vi: 'Gió thổi bay Bu rồi. Nghe kèn hít vào thì giữ E để ôm lan can, tới khi gió tắt.',
    },
    noisy: {
        en: 'The horn covered his words. Ask again (R) while it is silent.',
        vi: 'Kèn át mất lời chú. Chờ lúc im rồi bấm R hỏi lại.',
    },
    clank: { en: 'This key does not turn.', vi: 'Chìa này không xoay được.' },
    rope: {
        en: 'First a rope: without one the bridge is no use.',
        vi: 'Lấy dây trước đã, lát nữa cần để leo.',
    },
} satisfies Record<string, Text>;

export const nudges = {
    floor: line(
        'bu',
        'What did Mr. Kien say? I can ask again while it is quiet.',
        'Chú Kiên nói gì nhỉ? Lúc im thì hỏi lại được (R).',
    ),
    sheep: line(
        'bu',
        'Two buttons, and one of me. But there is a sheep!',
        'Hai cái nút mà có mình mình. Nhưng có con cừu kìa!',
    ),
};
export const tip: Text = {
    en: 'Hold E when the horn draws in its breath. R: ask again, while it is quiet. C: show the words.',
    vi: 'Kèn hít vào thì giữ E để bám. R: hỏi lại, lúc kèn im. C: hiện lời.',
};
export const grammar: readonly { title: Text; note: Text }[] = [
    {
        title: { en: 'both', vi: 'cả hai' },
        note: {
            en: 'Both switches are on.',
            vi: 'both + danh từ số nhiều + are.',
        },
    },
    {
        title: { en: 'neither', vi: 'không cái nào' },
        note: {
            en: 'Neither key fits. · Neither of us can swim.',
            vi: 'neither + danh từ số ít, động từ có -s. Nó đã có nghĩa “không”.',
        },
    },
    {
        title: { en: 'either', vi: 'một trong hai, cái nào cũng được' },
        note: {
            en: "Take either rope. · I can't hear either of them.",
            vi: "Trong câu đã có not (can't, don't) thì dùng either, không dùng neither.",
        },
    },
];
