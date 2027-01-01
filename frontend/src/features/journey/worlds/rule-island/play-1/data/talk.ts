/** Everything that is said in chapter 1, word for word after the script. */
import type { Line, Text } from '../../../../data/types';
import type { Ask } from '../../place/asks';
import type { Heard } from '../../place/desk';

export const YARDS = 5;
const loudspeaker: Text = { en: 'Loudspeaker', vi: 'Loa' };
/** What the loudspeaker reads out, one for each yard. */
export const rules = [
    {
        id: 'red',
        who: 'yen',
        by: loudspeaker,
        drum: true,
        en: 'Everybody must walk backwards on the red path.',
        vi: 'Trên lối đỏ mọi người phải đi lùi.',
        cover: 'walk backwards',
    },
    {
        id: 'grass',
        who: 'yen',
        by: loudspeaker,
        drum: true,
        en: "You mustn't step on the grass.",
        vi: 'Không được giẫm lên cỏ.',
        cover: "mustn't",
    },
    {
        id: 'umbrella',
        who: 'yen',
        by: loudspeaker,
        drum: true,
        en: "You don't have to carry an umbrella today.",
        vi: 'Hôm nay không cần mang ô.',
        cover: "don't have to",
    },
    {
        id: 'bell',
        who: 'yen',
        by: loudspeaker,
        drum: true,
        en: 'You have to stop when the bell rings.',
        vi: 'Chuông reo thì phải dừng lại.',
        cover: 'stop',
    },
    {
        id: 'bridge',
        who: 'yen',
        by: loudspeaker,
        drum: true,
        en: "You can run on the bridge, but you can't run in the square.",
        vi: 'Được chạy trên cầu, nhưng không được chạy trong quảng trường.',
        cover: 'can run on the bridge',
    },
] as const satisfies readonly Heard[];
export type RuleId = (typeof rules)[number]['id'];

/** Why it was right, once you are through. */
export const passed: Record<RuleId, Text> = {
    red: {
        en: '“must” is an order: on the red path you have no choice but to walk backwards.',
        vi: '“must” là bắt buộc. Loa nói “must walk backwards” nên trên gạch đỏ phải đi lùi.',
    },
    grass: {
        en: "“mustn't” forbids. Nobody may step on the grass, so Bu went around.",
        vi: "“mustn't” là cấm. Không ai được giẫm lên cỏ, nên Bu đi vòng theo lối đá.",
    },
    umbrella: {
        en: "“don't have to” means there is no need. It is not forbidden, only useless today.",
        vi: "“don't have to” là không cần, chứ không cấm. Cầm ô cũng được, nhưng chỉ thêm nặng.",
    },
    bell: {
        en: '“have to” is as strong as “must”: when the bell rings, you stand still.',
        vi: '“have to” mạnh như “must”: chuông reo là phải đứng im.',
    },
    bridge: {
        en: "“can” allows, “can't” does not: run on the bridge, walk in the square.",
        vi: "“can” là được, “can't” là không được: chạy trên cầu, còn trong sân thì đi bộ.",
    },
};
/** Short, for the list on the screen. */
export const short: Record<RuleId, Text> = {
    red: { en: 'Red path: must walk backwards', vi: 'Gạch đỏ: phải đi lùi' },
    grass: { en: "Grass: mustn't step on it", vi: 'Cỏ: cấm giẫm' },
    umbrella: { en: "Umbrella: don't have to", vi: 'Ô: không cần mang' },
    bell: { en: 'Bell: have to stop', vi: 'Chuông reo: phải dừng' },
    bridge: {
        en: "Bridge: can run. Square: can't",
        vi: 'Cầu: được chạy. Sân: không',
    },
};

/** What Bu did wrong when the whistle blows. The first time it only says where to listen. */
export type Fault = 'red' | 'grass' | 'bell' | 'run' | 'bridge';
export const faults: Record<Fault, { first: Text; then: Text }> = {
    red: {
        first: {
            en: 'Bu walked forwards on the red bricks. Listen again (R): how must everybody walk there?',
            vi: 'Bu vừa đi tới trên gạch đỏ. Nghe lại (R): ở đó mọi người phải đi kiểu gì?',
        },
        then: {
            en: '“backwards” is with your back first. Press Q, then walk over the red bricks.',
            vi: '“backwards” là đi lùi. Bấm Q để quay lưng, rồi hãy đi qua gạch đỏ.',
        },
    },
    grass: {
        first: {
            en: 'The whistle blew on the grass. Listen again (R): what does the loudspeaker forbid?',
            vi: 'Còi kêu lúc Bu ở trên cỏ. Nghe lại (R): loa cấm điều gì?',
        },
        then: {
            en: "“mustn't step on the grass” forbids it. Go around on the stones.",
            vi: "“mustn't step on the grass” là cấm giẫm lên cỏ. Đi vòng theo lối đá nhé.",
        },
    },
    bell: {
        first: {
            en: 'Bu moved while the bell was ringing. Listen again (R): what do you have to do then?',
            vi: 'Bu nhúc nhích lúc chuông reo. Nghe lại (R): chuông reo thì phải làm gì?',
        },
        then: {
            en: '“have to stop”: let go of every key until the bell is quiet.',
            vi: '“have to stop” là phải dừng. Thả hết phím ra cho tới khi chuông im.',
        },
    },
    run: {
        first: {
            en: 'Mr. Kien said: “No running in the square.” Let go of Shift.',
            vi: 'Chú Kiên đã dặn: “No running in the square.” Thả phím Shift ra nhé.',
        },
        then: {
            en: 'No running in the square. Only the bridge is different.',
            vi: 'Trong quảng trường không được chạy. Chỉ trên cầu mới được.',
        },
    },
    bridge: {
        first: {
            en: 'The bridge went up before Bu was over. Listen again (R): what can you do on the bridge?',
            vi: 'Cầu cất lên trước khi Bu qua kịp. Nghe lại (R): trên cầu được làm gì?',
        },
        then: {
            en: '“can run on the bridge”: hold Shift on the bridge, and let go behind it.',
            vi: '“can run on the bridge”: lên cầu thì giữ Shift mà chạy, qua cầu thì thả ra.',
        },
    },
};
export const withUmbrella: Text = {
    en: 'The umbrella is big, and the wind is strong. Is it really needed? Press R and listen.',
    vi: 'Ô to, gió lại mạnh nên Bu đi rất chậm. Có thật là cần không? Bấm R nghe lại.',
};

const newRule: Line = {
    who: 'kien',
    en: 'Is that a new rule?',
    vi: 'Luật mới à?',
    pose: 'nervous',
};
const order: Text = {
    en: 'The words are not in an order that says this yet.',
    vi: 'Thứ tự các mảnh chưa thành câu. Câu hỏi bắt đầu bằng trợ động từ, rồi tới “I”.',
};
export const asks = {
    backwards: {
        id: 'backwards',
        item: { en: 'To Mr. Kien', vi: 'Hỏi chú Kiên' },
        why: {
            en: 'Everybody walks backwards. Ask whether Bu must do it too.',
            vi: 'Ai cũng đi lùi. Hỏi xem mình có phải đi lùi không.',
        },
        meaning: 'Cháu có phải đi lùi không?',
        pieces: ['walk backwards', 'am', 'I', 'must', 'have to', 'do'],
        answer: ['do', 'I', 'have to', 'walk backwards'],
        also: [['must', 'I', 'walk backwards']],
        page: 0,
        reply: {
            who: 'kien',
            en: 'Of course! Everybody has to follow the rules.',
            vi: 'Tất nhiên rồi! Ai cũng phải theo luật.',
            pose: 'cross',
        },
        right: {
            en: '“have to” needs “do” in a question. “must” simply changes places with “I”.',
            vi: 'Câu hỏi với “have to” cần “do”: Do I have to…? Còn “must” thì chỉ đảo lên trước: Must I…?',
        },
        wrong: [
            {
                is: [
                    'do I must walk backwards',
                    'must I have to walk backwards',
                    'do I must have to walk backwards',
                ],
                line: {
                    who: 'kien',
                    en: 'Do you what? One verb at a time, please!',
                    vi: 'Cháu gì cơ? Mỗi lần một động từ thôi!',
                    pose: 'nervous',
                },
                why: {
                    en: '“must” never stands with “do” or “have to”. Take “do” with “have to”.',
                    vi: '“must” không đi chung với “do” hay “have to”. Có “do” thì dùng “have to”.',
                },
            },
            {
                piece: 'am',
                line: newRule,
                why: {
                    en: '“am” is not needed here: “have to” makes its question with “do”.',
                    vi: 'Ở đây không cần “am”: “have to” đặt câu hỏi bằng “do”.',
                },
            },
            { line: newRule, why: order },
        ],
    },
    run: {
        id: 'run',
        item: { en: 'To Mr. Kien', vi: 'Hỏi chú Kiên' },
        why: {
            en: 'The square is long. Ask whether you may run here.',
            vi: 'Quảng trường dài quá. Hỏi xem ở đây có được chạy không.',
        },
        meaning: 'Ở đây cháu chạy được không?',
        pieces: ['run', 'do', 'here', 'can', 'I', 'to run'],
        answer: ['can', 'I', 'run', 'here'],
        page: 1,
        reply: {
            who: 'kien',
            en: "No running in the square. I'm always watching.",
            vi: 'Không chạy trong quảng trường. Chú luôn nhìn đấy.',
            pose: 'cross',
        },
        right: {
            en: '“Can I” and then the bare verb: run, without “to”.',
            vi: '“Can I” rồi tới động từ nguyên mẫu: “run”, không có “to”.',
        },
        wrong: [
            {
                is: ['can I run'],
                free: true,
                line: {
                    who: 'kien',
                    en: 'Run where?',
                    vi: 'Chạy ở đâu?',
                    pose: 'nervous',
                },
                why: {
                    en: 'Good so far. He does not know which place you mean: add it.',
                    vi: 'Câu đúng rồi, nhưng chú chưa biết Bu hỏi chỗ nào. Thêm “ở đây” nhé.',
                },
            },
            {
                piece: 'to run',
                line: {
                    who: 'kien',
                    en: 'Can you... two run?',
                    vi: 'Cháu... hai người chạy à?',
                    pose: 'nervous',
                },
                why: {
                    en: 'After “can” there is no “to”. He heard “two run”!',
                    vi: 'Sau “can” không có “to”. Chú nghe thành “two run”: hai người chạy!',
                },
            },
            {
                piece: 'do',
                line: newRule,
                why: {
                    en: '“can” makes the question by itself, without “do”.',
                    vi: '“can” tự đặt được câu hỏi, không cần “do”.',
                },
            },
            { line: newRule, why: order },
        ],
    },
    umbrella: {
        id: 'umbrella',
        item: { en: 'To Bao', vi: 'Nói với Bảo' },
        why: {
            en: 'The sun shines, and Bao drags that big umbrella along. Tell him there is no need.',
            vi: 'Trời nắng mà Bảo khệ nệ ôm cái ô to. Nói cho bạn biết là không cần.',
        },
        meaning: 'Bạn không cần mang ô đâu.',
        end: '.',
        pieces: [
            'carry an umbrella',
            "mustn't",
            'you',
            'carrying',
            "don't have to",
        ],
        answer: ['you', "don't have to", 'carry an umbrella'],
        page: 2,
        reply: {
            who: 'bao',
            en: "Really? Oh, good! It's so heavy.",
            vi: 'Thật à? Ôi may quá! Nó nặng lắm.',
            pose: 'happy',
        },
        right: {
            en: "“don't have to”: no need. Bao may still carry it if he likes.",
            vi: "“don't have to” là không cần. Bảo thích thì vẫn mang được, nên không bị thổi còi.",
        },
        wrong: [
            {
                is: ["you mustn't carry an umbrella"],
                line: {
                    who: 'kien',
                    en: 'Umbrellas are allowed!',
                    vi: 'Được mang ô mà!',
                    pose: 'cross',
                },
                why: {
                    en: "“mustn't” forbids, so Bao got a fright. You want to say there is no need.",
                    vi: "“mustn't” là cấm, nên Bảo hoảng quá quăng ô đi. Bu chỉ muốn nói là không cần.",
                },
            },
            {
                line: {
                    who: 'bao',
                    en: 'Is that a new rule?',
                    vi: 'Luật mới à?',
                    pose: 'panic',
                },
                why: {
                    en: 'Start with “you”, then say “no need”, then the verb “carry”, not “carrying”.',
                    vi: 'Bắt đầu bằng “you”, rồi tới phần “không cần”, rồi động từ nguyên mẫu “carry”.',
                },
            },
        ],
    },
    grass: {
        id: 'grass',
        item: { en: 'To Hanh', vi: 'Nói với Hạnh' },
        why: {
            en: 'Hanh is about to cut across the grass, and Mr. Kien is coming. Tell her it is forbidden.',
            vi: 'Hạnh sắp cắt qua cỏ, mà chú Kiên đang tới. Nói cho bạn biết là cấm.',
        },
        meaning: 'Bạn không được đi trên cỏ.',
        end: '.',
        pieces: [
            'on the grass',
            'you',
            'to walk',
            "mustn't",
            "don't have to",
            'walk',
        ],
        answer: ['you', "mustn't", 'walk', 'on the grass'],
        page: 2,
        reply: {
            who: 'hanh',
            en: 'Oh! Thanks. I hate that whistle.',
            vi: 'Ối! Cảm ơn. Mình ghét cái còi đó.',
            pose: 'worried',
        },
        right: {
            en: "“mustn't” forbids, and after it comes the bare verb “walk”.",
            vi: "“mustn't” là cấm, và sau nó là động từ nguyên mẫu “walk”.",
        },
        wrong: [
            {
                is: ["you don't have to walk on the grass"],
                line: {
                    who: 'hanh',
                    en: 'I know. But it feels nice!',
                    vi: 'Mình biết. Nhưng đi thích lắm!',
                    pose: 'proud',
                },
                why: {
                    en: "“don't have to” only says there is no need, so she steps on it. You want to forbid it.",
                    vi: "“don't have to” chỉ là không cần, nên Hạnh vẫn bước lên cỏ. Muốn nói cấm thì khác.",
                },
            },
            {
                is: ["you mustn't walk"],
                free: true,
                line: {
                    who: 'hanh',
                    en: "Mustn't walk where?",
                    vi: 'Cấm đi ở đâu?',
                    pose: 'cross',
                },
                why: {
                    en: 'Good so far. Say where she must not walk.',
                    vi: 'Câu đúng rồi, nhưng thiếu chỗ. Nói rõ là cấm đi ở đâu.',
                },
            },
            {
                piece: 'to walk',
                line: {
                    who: 'hanh',
                    en: 'Is that a new rule?',
                    vi: 'Luật mới à?',
                    pose: 'cross',
                },
                why: {
                    en: "No “to” after “mustn't” and after “have to”: only “walk”.",
                    vi: "Sau “mustn't” không có “to”: chỉ là “walk”.",
                },
            },
            {
                line: {
                    who: 'hanh',
                    en: 'Is that a new rule?',
                    vi: 'Luật mới à?',
                    pose: 'cross',
                },
                why: {
                    en: 'Who, then the word that forbids, then the verb, then the place.',
                    vi: 'Thứ tự: ai, rồi chữ nói cấm, rồi động từ, cuối cùng là chỗ nào.',
                },
            },
        ],
    },
} as const satisfies Record<string, Ask>;
export type AskId = keyof typeof asks;

const line = (
    who: Line['who'],
    en: string,
    vi: string,
    pose?: Line['pose'],
): Line => ({
    who,
    en,
    vi,
    pose,
});
export const said = {
    hello: line(
        'kien',
        "Good morning! Have you heard today's rule?",
        'Chào buổi sáng! Cháu nghe luật hôm nay chưa?',
        'happy',
    ),
    drum: {
        ...line(
            'bu',
            'I can hear a drum. It covers the words.',
            'Mình nghe tiếng trống. Nó át mất lời.',
        ),
        bu: 'think',
    },
    caught: line(
        'kien',
        "You mustn't do that!",
        'Không được làm thế!',
        'cross',
    ),
    training: line(
        'hanh',
        "I'm training for the big race. Rules are so boring!",
        'Mình đang tập cho cuộc đua lớn. Luật lệ chán chết!',
        'cross',
    ),
    nervous: line(
        'kien',
        'I feel nervous without rules. What should I do with my whistle?',
        'Không có luật chú thấy lo. Chú biết làm gì với cái còi?',
        'nervous',
    ),
    who: line(
        'bu',
        'Who reads the rules? Can I meet them?',
        'Ai đọc luật thế ạ? Cháu gặp người đó được không?',
    ),
    locked: line(
        'kien',
        "You can't. The tower is locked, and you have to have a key.",
        'Không được. Tháp khoá rồi, và phải có chìa khoá.',
        'cross',
    ),
    sheep: line(
        'yen',
        'Good morning! Everybody must get enough sheep!',
        'Chào buổi sáng! Ai cũng phải có đủ cừu!',
    ),
    enough: {
        ...line('bu', 'Enough... sheep?', 'Đủ... cừu á?'),
        bu: 'surprise',
    },
} satisfies Record<string, Line>;

/** What Bu thinks when nothing happens. Only to be read. */
export const nudges = {
    kien: line(
        'bu',
        'The man with the whistle knows the rules. Let me ask him.',
        'Chú đeo còi biết luật. Lại hỏi chú thử.',
    ),
    yard: line(
        'bu',
        'I should listen to the rule again.',
        'Hay là nghe lại luật xem (R).',
    ),
    friends: line(
        'bu',
        'Somebody over there needs help.',
        'Đằng kia có người cần giúp.',
    ),
    tower: line(
        'bu',
        'All five rules, and then the tower.',
        'Nhớ đủ năm luật, rồi tới tháp.',
    ),
};

export const tip: Text = {
    en: 'The rules are only read aloud. R: hear it again. C: show the words. Q: walk backwards.',
    vi: 'Luật chỉ đọc qua loa. R: nghe lại. C: hiện lời. Q: đi lùi.',
};
export const grammar: readonly { title: Text; note: Text }[] = [
    {
        title: { en: 'must, have to', vi: 'phải' },
        note: {
            en: 'You must stop. · You have to stop. · Do I have to stop?',
            vi: 'Cả hai là bắt buộc. Câu hỏi: Must I…? hoặc Do I have to…?',
        },
    },
    {
        title: { en: "can, can't", vi: 'được, không được' },
        note: {
            en: "You can run here. · You can't run here. · Can I run here?",
            vi: 'Sau can, must là động từ nguyên mẫu, không có “to”.',
        },
    },
    {
        title: { en: "mustn't or don't have to", vi: 'cấm hay không cần' },
        note: {
            en: "You mustn't run. · You don't have to run.",
            vi: "“mustn't” là cấm chạy. “don't have to” là không cần chạy, chạy hay không cũng được.",
        },
    },
];
