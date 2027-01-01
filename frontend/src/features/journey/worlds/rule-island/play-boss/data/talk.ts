/** Everything that is said at the boss, word for word after the script. */
import type { Line, Text } from '../../../../data/types';
import type { Ask, Choice } from '../../place/asks';
import type { Heard } from '../../place/desk';

const line = (
    who: Line['who'],
    en: string,
    vi: string,
    pose?: Line['pose'],
): Line => ({ who, en, vi, pose });
const he: Text = { en: 'Mr. Noise shouts', vi: 'Ông Ồn hô' };

/* Round 1: one right word */

export type Thing =
    | 'sheep'
    | 'ship'
    | 'bed'
    | 'bell'
    | 'ball'
    | 'bowl'
    | 'basin'
    | 'eyes'
    | 'watch'
    | 'chair'
    | 'mic'
    | 'plain'
    | 'plain2';
export const things: Record<Thing, Text> = {
    sheep: { en: 'The sheep', vi: 'Con cừu' },
    ship: { en: 'The ship', vi: 'Con tàu' },
    bed: { en: 'The bed', vi: 'Cái giường' },
    bell: { en: 'The bell', vi: 'Cái chuông' },
    ball: { en: 'The ball', vi: 'Quả bóng' },
    bowl: { en: 'The bowl', vi: 'Cái bát' },
    basin: { en: 'Water for your hands', vi: 'Chậu nước' },
    eyes: { en: 'Two eyes', vi: 'Đôi mắt' },
    watch: { en: 'The wristwatch', vi: 'Đồng hồ đeo tay' },
    chair: { en: 'The chair', vi: 'Cái ghế' },
    mic: { en: 'The microphone', vi: 'Cái micro' },
    plain: { en: 'A blue carpet', vi: 'Tấm thảm xanh' },
    plain2: { en: 'A red carpet', vi: 'Tấm thảm đỏ' },
};
export type WordId = 'sheep' | 'bell' | 'wash' | 'sit' | 'carpet';
export type Order = {
    heard: Heard;
    /** Where you have to stand. Nothing: on none of them. */
    right?: Thing;
    others: readonly Thing[];
    /** Why it was right, and why it was not. */
    good: Text;
    bad: Text;
};
export const words: Record<WordId, Order> = {
    sheep: {
        heard: {
            id: 'sheep',
            who: 'noise',
            by: he,
            en: 'You must stand next to the sheep!',
            vi: 'Phải đứng cạnh con cừu!',
            cover: 'sheep',
        },
        right: 'sheep',
        others: ['ship', 'bed'],
        good: {
            en: '“sheep” has a long sound, “ship” a short one.',
            vi: '“sheep” (cừu) đọc dài, “ship” (tàu) đọc ngắn, còn “sleep” (ngủ) có âm “l”.',
        },
        bad: {
            en: 'He said “sheep”, with a long sound. “ship” is short, and “sleep” has an “l”.',
            vi: 'Ông hô “sheep” (cừu), đọc dài. “ship” (tàu) đọc ngắn, “sleep” (ngủ) có âm “l”.',
        },
    },
    bell: {
        heard: {
            id: 'bell',
            who: 'noise',
            by: he,
            en: 'You have to hold the bell!',
            vi: 'Phải cầm cái chuông!',
            cover: 'bell',
        },
        right: 'bell',
        others: ['ball', 'bowl'],
        good: {
            en: '“bell”, as in “red”. “ball” and “bowl” have other sounds.',
            vi: '“bell” (chuông) có âm “e” như “red”. “ball” là bóng, “bowl” là bát.',
        },
        bad: {
            en: 'He said “bell”. “ball” is round, and out of a “bowl” you eat.',
            vi: 'Ông hô “bell” là chuông. “ball” là quả bóng, “bowl” là cái bát.',
        },
    },
    wash: {
        heard: {
            id: 'wash',
            who: 'noise',
            by: he,
            en: 'You should wash your hands!',
            vi: 'Nên rửa tay!',
            cover: 'wash',
        },
        right: 'basin',
        others: ['eyes', 'watch'],
        good: {
            en: '“wash” ends softly: water for your hands.',
            vi: '“wash” (rửa) kết thúc êm. “watch” (nhìn, hoặc đồng hồ) có tiếng bật ở cuối.',
        },
        bad: {
            en: 'He said “wash”, and it ends softly. “watch” ends with a little knock.',
            vi: 'Ông hô “wash” là rửa, cuối từ đọc êm. “watch” là nhìn hoặc đồng hồ, cuối từ có tiếng bật.',
        },
    },
    sit: {
        heard: {
            id: 'sit',
            who: 'noise',
            by: he,
            en: 'You can sit now!',
            vi: 'Giờ được ngồi!',
            cover: 'sit',
        },
        right: 'chair',
        others: ['mic', 'bed'],
        good: {
            en: '“sit” is short. “sing” goes on in the nose.',
            vi: '“sit” (ngồi) ngắn và dừng hẳn. “sing” (hát) thì ngân trong mũi.',
        },
        bad: {
            en: 'He said “sit”: take the chair. To “sing” you need the microphone.',
            vi: 'Ông hô “sit” là ngồi: tới cái ghế. “sing” mới là hát, cần micro.',
        },
    },
    carpet: {
        heard: {
            id: 'carpet',
            who: 'noise',
            by: he,
            en: "You mustn't stay on the carpet!",
            vi: 'Không được ở lại trên thảm!',
            cover: "mustn't",
        },
        others: ['plain', 'plain2'],
        good: {
            en: "“mustn't” forbids: Bu stayed off the carpets.",
            vi: "“mustn't” là cấm: cấm ở trên thảm, nên Bu đứng ngoài sàn trống.",
        },
        bad: {
            en: "“mustn't stay on the carpet” forbids it. Stand on the bare floor.",
            vi: "“mustn't stay on the carpet” là cấm ở trên thảm. Phải đứng ngoài sàn trống.",
        },
    },
};

/* Round 2: both, one or none */

export type PairId = 'drums' | 'gap' | 'shields';
export const pairs: readonly {
    heard: Heard & { id: PairId };
    good: Text;
    bad: Text;
}[] = [
    {
        heard: {
            id: 'drums',
            who: 'noise',
            by: he,
            en: 'Both drums have to stop!',
            vi: 'Cả hai trống phải dừng!',
            cover: 'Both',
        },
        good: {
            en: '“both”: the one and the other. Now they are silent.',
            vi: '“both” là cả hai. Bu chặn đủ hai cái nên trống im hẳn.',
        },
        bad: {
            en: '“both” is two. One of them went on, twice as loud.',
            vi: '“both” là cả hai. Còn một cái chưa chặn nên nó đập to gấp đôi.',
        },
    },
    {
        heard: {
            id: 'gap',
            who: 'noise',
            by: he,
            en: 'Neither rope is safe. You have to jump!',
            vi: 'Cả hai dây đều không an toàn. Phải nhảy!',
            cover: 'Neither',
        },
        good: {
            en: '“neither”: not the one and not the other. So Bu jumped.',
            vi: '“neither” là không cái nào. Hai dây đều hỏng, nên Bu nhảy qua.',
        },
        bad: {
            en: '“Neither rope is safe”: both are bad. Jump over the gap with Space.',
            vi: '“Neither rope is safe”: cả hai dây đều hỏng. Phải nhảy qua khe (bấm Space).',
        },
    },
    {
        heard: {
            id: 'shields',
            who: 'noise',
            by: he,
            en: "Take either shield. You can't carry both!",
            vi: 'Lấy khiên nào cũng được. Không mang cả hai được đâu!',
            cover: 'either',
        },
        good: {
            en: '“either”: one of the two, no matter which.',
            vi: '“either” là một trong hai, cái nào cũng được. Một khiên là đủ che.',
        },
        bad: {
            en: '“either” is exactly one. None does not help, and two are too heavy.',
            vi: '“either” là đúng một cái. Không có khiên thì bị rơi trúng, hai khiên thì nặng quá.',
        },
    },
];

/* Round 3: down the tower */

export type CallId = 'slide' | 'rope' | 'coins';
export const calls = {
    slide: {
        id: 'slide',
        who: 'hanh',
        by: { en: 'Hanh, at the window', vi: 'Hạnh gọi từ cửa sổ' },
        en: 'Stop running and start sliding!',
        vi: 'Thôi chạy, chuyển sang trượt!',
        cover: 'sliding',
    },
    rope: {
        id: 'rope',
        who: 'kien',
        by: { en: 'Mr. Kien, at the window', vi: 'Chú Kiên gọi từ cửa sổ' },
        en: "You mustn't take the stairs. You should use the rope!",
        vi: 'Không được đi cầu thang. Nên dùng dây!',
        cover: "mustn't",
    },
    coins: {
        id: 'coins',
        who: 'bao',
        by: { en: 'Bao, at the window', vi: 'Bảo gọi từ cửa sổ' },
        en: "Don't stop to pick up the coins! Keep going!",
        vi: 'Đừng dừng lại nhặt tiền! Cứ chạy tiếp!',
        cover: "Don't stop",
    },
} as const satisfies Record<CallId, Heard>;
export const chased: Record<CallId, { right: Text; wrong: Text }> = {
    slide: {
        right: {
            en: '“start sliding”: down the rail, much quicker than on foot.',
            vi: '“stop running and start sliding” là thôi chạy, chuyển sang trượt. Trượt lan can nhanh hơn hẳn.',
        },
        wrong: {
            en: '“Stop running”! A step broke. Sliding down the rail was the way.',
            vi: '“Stop running” là thôi chạy. Bậc thang gãy rồi! Đáng lẽ phải trượt lan can.',
        },
    },
    rope: {
        right: {
            en: "“mustn't take the stairs” forbids, “should use the rope” is good advice.",
            vi: "“mustn't take the stairs” là cấm đi thang, “should use the rope” là nên dùng dây.",
        },
        wrong: {
            en: "“mustn't take the stairs”: they are full of pots.",
            vi: "“mustn't take the stairs” là không được đi cầu thang. Trên đó đầy nồi.",
        },
    },
    coins: {
        right: {
            en: "“Don't stop to pick up”: do not stand still for them. Bu ran on.",
            vi: "“Don't stop to pick up” là đừng dừng lại để nhặt. Bu chạy luôn.",
        },
        wrong: {
            en: 'Only bottle tops! “Keep going” was to run on.',
            vi: 'Toàn nắp chai! “Keep going” là cứ chạy tiếp mà.',
        },
    },
};

/* Round 4: silence */

/** Why does he not answer? */
export const why: Choice = {
    id: 'deaf',
    ask: {
        en: 'Bu talks to him, and he looks around as if nobody were there. Why?',
        vi: 'Bu nói mà ông cứ nhìn quanh như không có ai. Vì sao vậy?',
    },
    so: {
        en: 'If Bu knows this, Bu can find another way to tell him.',
        vi: 'Hiểu ra thì Bu mới tìm được cách khác để nói với ông.',
    },
    options: [
        {
            text: { en: 'He is angry with Bu', vi: 'Ông giận Bu' },
            why: {
                en: 'He looks frightened, not angry. He asks: “Is anybody there?”',
                vi: 'Ông trông sợ chứ không giận. Ông hỏi “Is anybody there?”: có ai ở đó không?',
            },
        },
        {
            text: { en: 'He does not hear Bu', vi: 'Ông không nghe thấy Bu' },
            right: true,
            why: {
                en: 'His ears are weak. That is why he never knew how loud he was. Bu can write it down.',
                vi: 'Tai ông yếu rồi, nên ông đâu biết mình ồn. Vậy thì viết lên bảng cho ông đọc.',
            },
        },
        {
            text: {
                en: 'He does not like talking',
                vi: 'Ông không thích nói chuyện',
            },
            why: {
                en: 'At the beginning he was happy to have a visitor. Something else is wrong.',
                vi: 'Lúc đầu có khách là ông mừng lắm mà. Chắc vì chuyện khác.',
            },
        },
    ],
};
export const asks = {
    loud: {
        id: 'loud',
        item: { en: "On Mr. Kien's board", vi: 'Viết lên bảng của chú Kiên' },
        why: {
            en: 'Nobody forbids him to play. It only need not be so loud, day and night. Tell him gently.',
            vi: 'Không ai cấm ông chơi trống. Chỉ là không cần to suốt ngày. Viết cho ông thật nhẹ nhàng.',
        },
        meaning: 'Ông không cần phải ồn suốt ngày.',
        end: '.',
        pieces: [
            'be loud',
            "mustn't",
            'you',
            'being loud',
            'all the time',
            "don't have to",
        ],
        answer: ['you', "don't have to", 'be loud', 'all the time'],
        page: 0,
        reply: line('noise', 'Am I loud?', 'Ta ồn lắm à?', 'confused'),
        right: {
            en: "“don't have to”: there is no need. He may still play.",
            vi: "“don't have to” là không cần, chứ không cấm. Ông vẫn được chơi.",
        },
        wrong: [
            {
                is: ["you mustn't be loud all the time", "you mustn't be loud"],
                free: true,
                line: line(
                    'noise',
                    'So I have to stop?',
                    'Vậy là ta phải dừng à?',
                    'sad',
                ),
                why: {
                    en: "“mustn't” forbids, and he puts his sticks down. Say that there is no need.",
                    vi: "“mustn't” nghe như cấm, nên ông buồn rầu buông dùi trống. Bu chỉ muốn nói là không cần.",
                },
            },
            {
                is: ["you don't have to be loud"],
                free: true,
                line: line('noise', 'Never?', 'Không bao giờ à?', 'sad'),
                why: {
                    en: 'Nearly. Now and then is fine: add how often.',
                    vi: 'Gần đúng rồi. Thỉnh thoảng to thì vẫn vui mà: thêm ý “suốt ngày”.',
                },
            },
            {
                line: line(
                    'noise',
                    'What does this mean?',
                    'Câu này nghĩa là gì?',
                    'confused',
                ),
                why: {
                    en: 'Who, then “no need”, then the bare verb “be”, then how often.',
                    vi: 'Thứ tự: ai, rồi phần “không cần”, rồi động từ nguyên mẫu “be”, rồi suốt ngày.',
                },
            },
        ],
    },
    doctor: {
        id: 'doctor',
        item: { en: "On Mr. Kien's board", vi: 'Viết lên bảng của chú Kiên' },
        why: {
            en: 'He has not heard well for years, and somebody can help him. Give him this advice.',
            vi: 'Tai ông kém đã lâu mà chưa ai nói. Khuyên ông đi khám tai.',
        },
        meaning: 'Ông nên đi khám tai.',
        end: '.',
        pieces: [
            'a doctor',
            'to see',
            'about your ears',
            'should',
            'you',
            'see',
        ],
        answer: ['you', 'should', 'see', 'a doctor', 'about your ears'],
        page: 1,
        reply: line(
            'noise',
            'My ears? I thought everybody was whispering. For years!',
            'Tai ta à? Ta cứ tưởng mọi người thì thầm. Bao nhiêu năm nay!',
            'surprised',
        ),
        right: {
            en: '“should” and the bare verb: friendly advice.',
            vi: '“should” + động từ nguyên mẫu: một lời khuyên nhẹ nhàng.',
        },
        wrong: [
            {
                is: ['you should see a doctor'],
                free: true,
                line: line(
                    'noise',
                    'A doctor? But I feel fine!',
                    'Bác sĩ à? Nhưng ta khoẻ mà!',
                    'confused',
                ),
                why: {
                    en: 'Nearly. He does not know what is wrong: say what it is about.',
                    vi: 'Gần đúng rồi. Ông chưa biết mình bị gì: nói rõ khám cái gì.',
                },
            },
            {
                piece: 'to see',
                line: line(
                    'noise',
                    'What does this mean?',
                    'Câu này nghĩa là gì?',
                    'confused',
                ),
                why: {
                    en: 'After “should” there is no “to”: see.',
                    vi: 'Sau “should” không có “to”: chỉ là “see”.',
                },
            },
            {
                line: line(
                    'noise',
                    'What does this mean?',
                    'Câu này nghĩa là gì?',
                    'confused',
                ),
                why: {
                    en: 'Who, then “should”, then the verb, then whom, then about what.',
                    vi: 'Thứ tự: ai, “should”, động từ, gặp ai, về chuyện gì.',
                },
            },
        ],
    },
} as const satisfies Record<string, Ask>;
export type AskId = keyof typeof asks;

const invite = line(
    'bu',
    'Would you like to play for us this evening?',
    'Tối nay ông chơi cho bọn cháu nghe nhé?',
);
const both = line(
    'bu',
    'Both of us love music.',
    'Cả hai ông cháu mình đều mê nhạc.',
);
/** Whatever you say, he is glad. */
export const kind: Choice = {
    id: 'kind',
    ask: {
        en: 'What does Bu say to cheer him up?',
        vi: 'Bu nói gì để ông vui lên?',
    },
    so: { en: 'Both are good.', vi: 'Câu nào cũng được.' },
    options: [
        {
            text: { en: invite.en, vi: `${invite.en} (${invite.vi})` },
            right: true,
            line: invite,
            why: {
                en: '“Would you like to…?” is an invitation.',
                vi: '“Would you like to…?” là lời mời. Ông mừng lắm!',
            },
        },
        {
            text: { en: both.en, vi: `${both.en} (${both.vi})` },
            right: true,
            line: both,
            why: {
                en: '“Both of us”: he and Bu, two friends of music.',
                vi: '“Both of us” là cả hai chúng ta. Ông thấy có bạn rồi!',
            },
        },
    ],
};

/* A lost round: Ms. Yen whispers a few questions */

const kinds = (right: 0 | 1 | 2, reason: Text): Choice['options'] =>
    (
        [
            { en: 'You have to', vi: 'Phải' },
            { en: 'Forbidden', vi: 'Cấm' },
            { en: 'Up to you', vi: 'Tuỳ' },
        ] as const
    ).map((text, i) => ({ text, right: i === right, why: reason }));
const yen: Text = {
    en: 'Ms. Yen whispers on the radio',
    vi: 'Cô Yến thì thầm qua bộ đàm',
};
export type Practice = Choice & { heard?: Heard };
export const practice: Record<'words' | 'pairs', readonly Practice[]> = {
    words: [
        {
            id: 'practice-run',
            heard: {
                id: 'practice-run',
                who: 'yen',
                by: yen,
                en: "You can run on the bridge, but you can't run in the square.",
                vi: 'Được chạy trên cầu, nhưng không được chạy trong quảng trường.',
                cover: 'can run on the bridge',
            },
            ask: {
                en: 'Where can you run?',
                vi: 'Nghe cô Yến: được chạy ở đâu?',
            },
            options: (
                [
                    [{ en: 'On the bridge', vi: 'Trên cầu' }, true],
                    [{ en: 'In the square', vi: 'Trong quảng trường' }, false],
                    [{ en: 'In both places', vi: 'Cả hai nơi' }, false],
                ] as const
            ).map(([text, right]) => ({
                text,
                right,
                why: {
                    en: "“can run on the bridge”, but “can't run in the square”.",
                    vi: "“can” là được: trên cầu. “can't” là không được: trong quảng trường.",
                },
            })),
        },
        {
            id: 'practice-pay',
            ask: {
                en: "“You don't have to pay.” What is that?",
                vi: "“You don't have to pay.” là phải, cấm, hay tuỳ?",
            },
            options: kinds(2, {
                en: "“don't have to” is not a ban: you may, but you need not.",
                vi: "“don't have to” không phải là cấm: không cần, làm hay không cũng được.",
            }),
        },
        {
            id: 'practice-sleep',
            heard: {
                id: 'practice-sleep',
                who: 'yen',
                by: yen,
                en: 'Everybody should get enough sleep.',
                vi: 'Ai cũng nên ngủ đủ.',
                cover: 'sleep',
            },
            ask: {
                en: 'Which word do you hear at the end?',
                vi: 'Nghe cô Yến: cuối câu là từ nào?',
            },
            options: [
                {
                    text: { en: 'sheep', vi: 'sheep' },
                    why: {
                        en: 'Listen for the “l”: sleep.',
                        vi: 'Nghe kỹ âm “l”: “sleep” là ngủ.',
                    },
                },
                {
                    text: { en: 'sleep', vi: 'sleep' },
                    right: true,
                    why: {
                        en: 'There is an “l” in it: sleep.',
                        vi: 'Có âm “l”: “sleep” là ngủ.',
                    },
                },
            ],
        },
        {
            id: 'practice-wash',
            heard: {
                id: 'practice-wash',
                who: 'yen',
                by: yen,
                en: 'You should wash both hands.',
                vi: 'Nên rửa cả hai tay.',
                cover: 'wash',
            },
            ask: {
                en: 'Which word do you hear?',
                vi: 'Nghe cô Yến: nên làm gì với hai tay?',
            },
            options: [
                {
                    text: { en: 'wash', vi: 'wash' },
                    right: true,
                    why: {
                        en: 'It ends softly: wash.',
                        vi: 'Cuối từ êm: “wash” là rửa.',
                    },
                },
                {
                    text: { en: 'watch', vi: 'watch' },
                    why: {
                        en: '“watch” ends with a little knock.',
                        vi: '“watch” (nhìn) có tiếng bật ở cuối.',
                    },
                },
            ],
        },
    ],
    pairs: [
        {
            id: 'practice-both',
            ask: {
                en: "“___ shops are open, so let's visit the first one, then the second one.”",
                vi: "“___ shops are open, so let's visit the first one, then the second one.” Điền từ nào?",
            },
            options: ['Neither', 'Both', 'Either'].map((word) => ({
                text: { en: word, vi: word },
                right: word === 'Both',
                why: {
                    en: 'They visit the two of them: both, and “are”.',
                    vi: 'Đi cả hai tiệm, và “shops are” là số nhiều: “Both”.',
                },
            })),
        },
        {
            id: 'practice-neither',
            ask: {
                en: "“___ key works. We can't get in!”",
                vi: "“___ key works. We can't get in!” Điền từ nào?",
            },
            options: ['Both', 'Either', 'Neither'].map((word) => ({
                text: { en: word, vi: word },
                right: word === 'Neither',
                why: {
                    en: 'They cannot get in: not the one and not the other.',
                    vi: 'Không vào được, tức là không chìa nào dùng được: “Neither”.',
                },
            })),
        },
        {
            id: 'practice-open',
            heard: {
                id: 'practice-open',
                who: 'yen',
                by: yen,
                en: 'Both shops sell hats, but neither of them is open today.',
                vi: 'Cả hai tiệm đều bán mũ, nhưng hôm nay không tiệm nào mở.',
                cover: 'neither',
            },
            ask: {
                en: 'Can you buy a hat there today?',
                vi: 'Nghe cô Yến: hôm nay mua mũ ở đó được không?',
            },
            options: (
                [
                    [{ en: 'Yes, in both', vi: 'Được, ở cả hai tiệm' }, false],
                    [{ en: 'Yes, in one', vi: 'Được, ở một tiệm' }, false],
                    [{ en: 'No', vi: 'Không' }, true],
                ] as const
            ).map(([text, right]) => ({
                text,
                right,
                why: {
                    en: '“neither of them is open”: no shop is open today.',
                    vi: '“neither of them is open”: hôm nay không tiệm nào mở.',
                },
            })),
        },
    ],
};

export const said = {
    visitor: line(
        'noise',
        'A visitor! Would you like to play a game?',
        'Có khách! Cháu muốn chơi một trò không?',
        'happy',
    ),
    quieter: line(
        'bu',
        "I'd like to talk. Could you be a little quieter?",
        'Cháu muốn nói chuyện. Ông khẽ hơn một chút được không ạ?',
    ),
    louder: line(
        'noise',
        'LOUDER? Of course!',
        'TO HƠN à? Được ngay!',
        'happy',
    ),
    stopped: line(
        'noise',
        'Why did everything stop? Is anybody there?',
        'Sao mọi thứ dừng hết rồi? Có ai ở đó không?',
        'worried',
    ),
    clinic: line(
        'yen',
        'Come to the clinic tomorrow. I can help you.',
        'Mai ông tới phòng khám nhé. Tôi giúp được.',
        'calm',
    ),
    free: line(
        'kien',
        'So there were no rules at all? I feel... free!',
        'Vậy là chẳng có luật nào cả? Chú thấy... tự do!',
        'happy',
    ),
    music: line(
        'hanh',
        'Can we keep one rule? Music every evening at six!',
        'Mình giữ một luật thôi được không? Sáu giờ tối nào cũng có nhạc!',
        'proud',
    ),
    sheep: line(
        'bao',
        'And can I keep one sheep?',
        'Còn mình giữ một con cừu được không?',
        'happy',
    ),
    strange: line(
        'noise',
        "There's something in my horn. That's why it sounds strange.",
        'Có gì kẹt trong kèn của ta. Hèn gì nó kêu lạ thế.',
        'confused',
    ),
    ticket: line(
        'bu',
        "Another piece of the ticket! That's four.",
        'Lại một mảnh vé! Bốn mảnh rồi.',
    ),
    hat: line(
        'bu',
        "There's a detective hat on the back. Somebody is leaving these for me!",
        'Mặt sau có chiếc mũ thám tử. Có người để lại mấy mảnh này cho mình!',
    ),
    boat: line(
        'kien',
        'The next boat goes to Detective Town. You should ask there.',
        'Chuyến đò tới đi Thành Phố Thám Tử. Cháu nên hỏi ở đó.',
        'happy',
    ),
    birthday: line(
        'bu',
        "A detective needs a hat. And it's almost my birthday!",
        'Thám tử thì phải có mũ. Mà sắp tới sinh nhật mình rồi!',
    ),
} satisfies Record<string, Line>;

export type Rules = { title: Text; steps: readonly Text[] };
export const rules: Record<'words' | 'pairs' | 'chase', Rules> = {
    words: {
        title: {
            en: 'Round 1: the right word',
            vi: 'Hiệp 1: nghe cho đúng chữ',
        },
        steps: [
            {
                en: 'He shouts an order. Run to the carpet that he means, and stay on it.',
                vi: 'Ông hô một lệnh. Chạy tới đúng tấm thảm ông nói, rồi đứng yên trên đó.',
            },
            {
                en: 'R hears it again. Only while the drums rest you understand him.',
                vi: 'Bấm R để nghe lại. Chỉ lúc trống nghỉ mới nghe rõ.',
            },
            {
                en: 'Pots fall where a shadow is. You have three earplugs: each mistake costs one.',
                vi: 'Nồi rơi xuống chỗ có bóng, tránh ra. Bu có ba nút tai, mỗi lần sai mất một cái.',
            },
        ],
    },
    pairs: {
        title: {
            en: 'Round 2: both, one or none',
            vi: 'Hiệp 2: cả hai, một, hay không cái nào',
        },
        steps: [
            {
                en: 'Two drums, two ropes, two shields come one after the other.',
                vi: 'Lần lượt có hai cái trống, hai sợi dây, hai tấm khiên.',
            },
            {
                en: 'Listen: both, neither or either? Then do just that. R hears it again.',
                vi: 'Nghe xem ông hô “both”, “neither” hay “either”, rồi làm đúng như vậy. R để nghe lại.',
            },
            {
                en: 'E touches or takes, Space jumps. Three new earplugs.',
                vi: 'E để chạm hoặc lấy, Space để nhảy. Có ba nút tai mới.',
            },
        ],
    },
    chase: {
        title: {
            en: 'Round 3: down the tower!',
            vi: 'Hiệp 3: rượt xuống tháp!',
        },
        steps: [
            {
                en: 'He grabs his biggest horn and runs. After him: hold Shift!',
                vi: 'Ông ôm cái kèn to nhất chạy mất. Đuổi theo: giữ Shift!',
            },
            {
                en: 'Your friends call from the windows, without drums. If you missed it, stand still or press R.',
                vi: 'Ba người bạn gọi từ cửa sổ, lần này không có trống. Nghe sót thì đứng lại hoặc bấm R.',
            },
            {
                en: 'You cannot lose here. A mistake only costs a few seconds.',
                vi: 'Hiệp này không thua được. Sai thì chỉ chậm vài giây.',
            },
        ],
    },
};
export const notes = {
    loud: {
        en: 'The drums cover it. Wait for the rest, then press R.',
        vi: 'Trống đang át hết. Đợi lúc trống nghỉ rồi hãy bấm R.',
    },
    pot: {
        en: 'A pot! Step away when a shadow grows on the floor.',
        vi: 'Trúng nồi rồi! Thấy bóng lớn dần trên sàn thì tránh ra.',
    },
    late: {
        en: 'Time is up. Listen in the rest, then run.',
        vi: 'Hết giờ rồi. Nghe lúc trống nghỉ rồi chạy ngay nhé.',
    },
    lost: {
        en: 'No earplugs left! Ms. Yen has a few questions for you, and then this round begins again.',
        vi: 'Hết nút tai rồi! Cô Yến cho Bu luyện vài câu, rồi chơi lại đúng hiệp này.',
    },
} satisfies Record<string, Text>;
export const nudges = {
    words: line(
        'bu',
        'I should listen again while the drums rest.',
        'Đợi trống nghỉ rồi nghe lại xem (R).',
    ),
    quiet: line(
        'bu',
        'He looks so small without his drums.',
        'Không có trống, trông ông nhỏ xíu.',
    ),
};
export const tip: Text = {
    en: 'R hears him again: do it while the drums rest. Shadows on the floor are falling pots.',
    vi: 'R để nghe lại: bấm lúc trống nghỉ. Bóng trên sàn là nồi sắp rơi.',
};
export const grammar: readonly { title: Text; note: Text }[] = [
    {
        title: {
            en: "must, mustn't, don't have to",
            vi: 'phải, cấm, không cần',
        },
        note: {
            en: "You must stop. · You mustn't stop. · You don't have to stop.",
            vi: "“mustn't” là cấm. “don't have to” chỉ là không cần.",
        },
    },
    {
        title: { en: 'should', vi: 'nên' },
        note: {
            en: 'You should see a doctor.',
            vi: 'Lời khuyên: should + động từ nguyên mẫu, không có “to”.',
        },
    },
    {
        title: {
            en: 'both, either, neither',
            vi: 'cả hai, một trong hai, không cái nào',
        },
        note: {
            en: 'Both drums are loud. · Take either shield. · Neither rope is safe.',
            vi: 'both + số nhiều; either, neither + số ít.',
        },
    },
    {
        title: {
            en: 'stop doing, stop to do',
            vi: 'thôi làm, dừng lại để làm',
        },
        note: {
            en: "Stop running! · Don't stop to pick up the coins!",
            vi: 'stop running: thôi chạy. stop to pick up: dừng lại để nhặt.',
        },
    },
];
