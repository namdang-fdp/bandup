/** What is said on top of the hill: four rounds with a tree that cannot decide, and how it does. */
import type { Line, Text } from '../../../data/types';
import type { Ask } from '../kit/ask';
import { bu, duy, lam, pip, tree } from '../kit/lines';

const t = (en: string, vi: string): Text => ({ en, vi });

export const said = {
    hello: [
        tree(
            "If I bloom tonight, everyone will see me. If I don't, nobody will laugh.",
            'Nếu tối nay ta nở hoa, ai cũng sẽ thấy. Nếu không nở thì chẳng ai cười.',
        ),
        tree(
            'So I think, and think, and think.',
            'Nên ta cứ nghĩ, nghĩ, rồi nghĩ.',
        ),
    ],
    dream: tree('Is that a dream or a plan?', 'Đó là mơ hay là kế hoạch?'),
    afraid: tree(
        "Fifty years ago I was afraid. I didn't open my flower.",
        'Năm mươi năm trước ta sợ. Ta đã không mở hoa.',
    ),
    summer: tree(
        'If I had bloomed, the birds would have come. I waited all summer, and it was very quiet.',
        'Nếu ta nở hoa thì chim đã tới. Ta đợi cả mùa hè, im ắng lắm.',
    ),
    tell: tree(
        "Tell me about a choice you made. One sentence at a time. I'll listen.",
        'Kể ta nghe một lựa chọn của cháu. Từng câu một thôi. Ta nghe đây.',
    ),
    later: tree('Maybe later?', 'Để sau nhé?'),
    bloom: tree(
        'I did it. If I had waited, I would have missed this.',
        'Ta làm được rồi. Nếu còn đợi thì ta đã lỡ mất cảnh này.',
    ),
    decided: duy(
        "I've decided. I'm going to study photography. And I'll come home every Tết.",
        'Mình quyết rồi. Mình sẽ học chụp ảnh. Và Tết nào cũng về.',
    ),
    paths: lam('The paths have stopped moving!', 'Đường hết đổi rồi!'),
    traveller: tree(
        "A traveller gave me this fifty years ago. 'If somebody small comes with five pieces,' they said, 'give them this one.'",
        'Năm mươi năm trước một người khách đưa ta cái này. Họ dặn: "Nếu có ai nhỏ xíu mang năm mảnh tới thì đưa họ mảnh này."',
    ),
    old: bu(
        "Fifty years ago? But I'm not that old!",
        'Năm mươi năm trước? Mình đâu có già vậy!',
    ),
    letters: pip(
        'If you write to me, use big letters!',
        'Có viết thư thì viết chữ to nha!',
    ),
};

/* 1. Listen, and be in the right place */

export type Danger = 'nuts' | 'flood' | 'wind';
export const dangers: readonly {
    id: Danger;
    line: Line;
    why: Text;
    no: Text;
}[] = [
    {
        id: 'nuts',
        line: tree(
            'If I shake my left arm, the nuts fall on the left.',
            'Ta rung tay trái thì hạt rụng bên trái.',
        ),
        why: t(
            'The arm on the left was shaking, so the right side was safe.',
            'Cành bên trái rung thì hạt rơi "on the left". Chạy sang phải là đúng!',
        ),
        no: t(
            'The nuts fall "on the left". Run to the other side.',
            'Hạt rơi "on the left": bên trái màn hình. Chạy sang bên phải nhé.',
        ),
    },
    {
        id: 'flood',
        line: tree(
            'If you stand on my roots, they will lift you up.',
            'Đứng lên rễ thì rễ sẽ nâng cháu lên.',
        ),
        why: t(
            'On the roots you stay above all the leaves.',
            '"Stand on my roots, they will lift you up": lên rễ là khỏi bị lá vùi!',
        ),
        no: t(
            'The leaves have covered Bu. Stand "on my roots": the two big brown knots.',
            'Lá vùi mất Bu rồi. "On my roots" là đứng lên hai khúc rễ to hai bên gốc.',
        ),
    },
    {
        id: 'wind',
        line: tree(
            "If you stay near me, you'll be safe. If you run away, the wind will catch you.",
            'Ở gần ta thì an toàn. Chạy xa thì gió sẽ cuốn.',
        ),
        why: t(
            'Near the tree there is no wind.',
            '"Stay near me, you\'ll be safe": đứng sát gốc nên gió không cuốn được.',
        ),
        no: t(
            'The wind has caught Bu. "Stay near me": go close to the trunk.',
            'Gió cuốn Bu rồi. "Stay near me" là đứng sát gốc cây.',
        ),
    },
];

/* 2. Up into the branches */

const to = { who: 'tree', pose: 'confused', wrong: 'surprised' } as const;
const plan = (why: Text, ...pieces: string[]) => ({
    pieces,
    line: said.dream,
    why,
});
export const climbs: readonly Ask[] = [
    {
        id: 'light',
        to,
        item: t('the thin branch', 'cành mỏng'),
        why: t(
            'The first branch is thin, and Bu is too heavy. Imagine something.',
            'Cành đầu mỏng lắm, Bu mà lên là gãy. Tưởng tượng mình nhẹ hơn đi.',
        ),
        pieces: [
            'I am lighter',
            "the branch wouldn't break",
            'If',
            'I were lighter',
        ],
        answer: ['If', 'I were lighter', "the branch wouldn't break"],
        also: [["the branch wouldn't break", 'If', 'I were lighter']],
        meaning: 'Nếu mình nhẹ hơn thì cành đâu có gãy.',
        wrong: [
            plan(
                t(
                    '"I am" says it is true. You only imagine it: "If I were…".',
                    '"I am lighter" là nói chuyện có thật. Đang tưởng tượng thì "If I were…".',
                ),
                'I am lighter',
            ),
        ],
        because: t(
            'Imagined, now: "were", then "wouldn\'t" + verb.',
            'Không có thật bây giờ: "were", rồi "wouldn\'t" + động từ.',
        ),
        page: 1,
    },
    {
        id: 'tail',
        to,
        item: t('the gap', 'khoảng trống'),
        why: t(
            'The next branch is far away. Who can jump like that, and what would Bu need?',
            'Cành kế xa quá. Pip thì nhảy được nhờ cái đuôi. Bu thì sao?',
        ),
        pieces: [
            'I could jump like Pip',
            'If',
            "I'll have a tail",
            'I had a tail',
        ],
        answer: ['If', 'I had a tail', 'I could jump like Pip'],
        also: [['I could jump like Pip', 'If', 'I had a tail']],
        meaning: 'Nếu mình có đuôi thì mình nhảy được như Pip.',
        wrong: [
            plan(
                t(
                    '"I\'ll have a tail" is a plan, and no "will" comes after "If".',
                    '"I\'ll have" là kế hoạch sẽ làm thật, mà sau "If" cũng không dùng "will".',
                ),
                "I'll have a tail",
            ),
        ],
        because: t(
            'Bu has no tail: "If I had…, I could…".',
            'Bu không có đuôi thật, nên là "If I had…, I could…".',
        ),
        page: 1,
    },
];

/* 3. What the tree is sorry about */

export const regret: Ask = {
    id: 'regret',
    to,
    item: t('for the tree', 'nói giúp cái cây'),
    why: t(
        'It did not open its flower fifty years ago. Say what it is sorry about.',
        'Năm mươi năm trước cây không dám mở hoa. Nói giúp điều nó tiếc.',
    ),
    pieces: ['opened my flower', 'I have', 'I wish', 'I had'],
    answer: ['I wish', 'I had', 'opened my flower'],
    meaning: 'Ước gì ta đã mở hoa.',
    wrong: [
        {
            pieces: ['I have'],
            line: said.dream,
            why: t(
                '"I have opened" would mean that the flower is open. It is not.',
                '"I have opened" nghĩa là hoa đã nở rồi. Cây tiếc vì đã không mở: "I had".',
            ),
        },
    ],
    because: t(
        'Sorry about the past: "I wish" + "had" + third form.',
        'Tiếc chuyện đã qua: "I wish" + "had" + V3.',
    ),
    page: 2,
};
export const heard: {
    options: readonly Text[];
    right: number;
    why: Text;
    no: Text;
} = {
    options: [
        t('The birds came in summer.', 'Mùa hè chim đã tới.'),
        t("The birds didn't come.", 'Chim đã không tới.'),
        t('The flower opened.', 'Hoa đã nở.'),
    ],
    right: 1,
    why: t(
        '"If I had bloomed, the birds would have come": neither of the two happened.',
        '"If I had bloomed, the birds would have come": nói ngược sự thật. Hoa không nở, chim không tới.',
    ),
    no: t(
        '"Would have come" means that they did not. And it was "very quiet".',
        '"Would have come" là đáng lẽ đã tới, tức là không tới. Cây còn nói "very quiet".',
    ),
};

/* 4. The story of a choice, in five sentences */

export type TopicId = 'school' | 'friend' | 'trip';
export type Part = {
    right: Text;
    /** Does not go on with the story. */
    wrong: string;
    /** Why that is so. */
    why: Text;
};
const CHOICE = t(
    'The tree asks about a choice you have made: "I had to choose between…".',
    'Cây hỏi một lựa chọn đã qua: "I had to choose between…".',
);
const HARD = t(
    'This part says why it was hard: "It was hard because…".',
    'Phần này nói vì sao khó chọn: "It was hard because…".',
);
const RESULT = t(
    '"In the end" tells what came of it, in the past.',
    '"In the end" kể kết quả của chuyện đã qua.',
);
const ELSE = t(
    'It is past, so what did not happen needs "had" and "would have".',
    'Chuyện đã qua mà không xảy ra: "had" + V3, "would have" + V3.',
);
const NEXT = t(
    'The last part is about next time: "if I have to…, I\'ll…".',
    'Phần cuối nói về lần sau: "if I have to choose, I\'ll…".',
);
const part = (right: Text, wrong: string, why: Text): Part => ({
    right,
    wrong,
    why,
});
export const topics: Record<
    TopicId,
    { title: Text; parts: readonly [Part, Part, Part, Part, Part] }
> = {
    school: {
        title: t('a school', 'một ngôi trường'),
        parts: [
            part(
                t(
                    'I had to choose between a big school and a small one.',
                    'Mình phải chọn giữa một trường to và một trường nhỏ.',
                ),
                'My classroom has four windows.',
                CHOICE,
            ),
            part(
                t(
                    'It was hard because both schools were good.',
                    'Khó vì trường nào cũng tốt.',
                ),
                'My school bag is very heavy.',
                HARD,
            ),
            part(
                t(
                    'In the end, I chose the small one near my house.',
                    'Cuối cùng mình chọn trường nhỏ gần nhà.',
                ),
                "I'll think about it next week.",
                RESULT,
            ),
            part(
                t(
                    "If I hadn't done that, I would have spent two hours on the bus every day.",
                    'Không làm vậy thì ngày nào mình cũng đã mất hai tiếng trên xe buýt.',
                ),
                "If I miss the bus, I'll walk home.",
                ELSE,
            ),
            part(
                t(
                    "Next time, if I have to choose, I'll visit both places first.",
                    'Lần sau nếu phải chọn, mình sẽ tới xem cả hai nơi trước.',
                ),
                'I visited my grandmother yesterday.',
                NEXT,
            ),
        ],
    },
    friend: {
        title: t('a friend', 'một người bạn'),
        parts: [
            part(
                t(
                    'I had to choose between a party and a friend who needed help.',
                    'Mình phải chọn giữa một bữa tiệc và một người bạn đang cần giúp.',
                ),
                'My friend has a new bicycle.',
                CHOICE,
            ),
            part(
                t(
                    'It was hard because all my classmates were at the party.',
                    'Khó vì cả lớp đều ở bữa tiệc.',
                ),
                'Parties usually start at seven.',
                HARD,
            ),
            part(
                t(
                    'In the end, I stayed and helped my friend.',
                    'Cuối cùng mình ở lại giúp bạn.',
                ),
                "I can't decide what to wear.",
                RESULT,
            ),
            part(
                t(
                    "If I hadn't helped, my friend would have failed the exam.",
                    'Mình không giúp thì bạn mình đã thi trượt.',
                ),
                "If my friend calls, I'll answer the phone.",
                ELSE,
            ),
            part(
                t(
                    "Next time, if I have to choose, I'll do the same.",
                    'Lần sau nếu phải chọn, mình cũng sẽ làm vậy.',
                ),
                'I did my homework last night.',
                NEXT,
            ),
        ],
    },
    trip: {
        title: t('a trip', 'một chuyến đi'),
        parts: [
            part(
                t(
                    'I had to choose between the sea and the mountains.',
                    'Mình phải chọn giữa biển và núi.',
                ),
                "I'll buy a hat tomorrow morning.",
                CHOICE,
            ),
            part(
                t(
                    'It was hard because my friends wanted different things.',
                    'Khó vì bạn bè mỗi người một ý.',
                ),
                'The mountains are taller than my house.',
                HARD,
            ),
            part(
                t(
                    'In the end, we went to the mountains.',
                    'Cuối cùng tụi mình đi núi.',
                ),
                "We're still talking about it.",
                RESULT,
            ),
            part(
                t(
                    "If we hadn't gone there, we would have missed the sunrise.",
                    'Không đi thì đã lỡ mất cảnh mặt trời mọc.',
                ),
                "If we go there, we'll take a bus.",
                ELSE,
            ),
            part(
                t(
                    "Next time, if I have to choose, I'll ask everybody first.",
                    'Lần sau nếu phải chọn, mình sẽ hỏi mọi người trước.',
                ),
                'Last time, nobody asked me.',
                NEXT,
            ),
        ],
    },
};
export const TOPICS = Object.keys(topics) as TopicId[];
/** What each of the five sentences is for. */
export const asksFor: readonly Text[] = [
    t('What did you have to choose?', 'Phải chọn giữa những gì?'),
    t('Why was it hard?', 'Vì sao khó chọn?'),
    t('How did it end?', 'Kết quả ra sao?'),
    t('What if you had not done that?', 'Nếu đã không làm vậy thì sao?'),
    t('And next time?', 'Còn lần sau?'),
];
/** Both sentences, and which of them is right: not always the same one. */
export function partOf(topic: TopicId, step: number) {
    const now = topics[topic].parts[step];
    const right = [0, 1, 1, 0, 1][step];
    const options = [now.right.en, now.wrong];
    return {
        ...now,
        at: right,
        options: right ? options.toReversed() : options,
    };
}

/* Before a round, and when it is lost */

export type Round = 1 | 2 | 3 | 4;
export const rounds: Record<Round, { title: Text; steps: readonly Text[] }> = {
    1: {
        title: t('Round 1: listen and dodge', 'Hiệp 1: Nghe và né'),
        steps: [
            t(
                'The tree cannot decide, and then things fall down. It tells you before.',
                'Mỗi lần phân vân, cây làm rơi đủ thứ. Nhưng nó luôn báo trước.',
            ),
            t(
                'Listen to its sentence, and run to the safe place with WASD.',
                'Nghe câu nó nói, rồi chạy tới chỗ an toàn bằng WASD.',
            ),
            t(
                'Bu has three big leaves as shields. A hit costs one.',
                'Bu có ba chiếc lá che. Trúng một lần là mất một lá.',
            ),
        ],
    },
    2: {
        title: t('Round 2: climb', 'Hiệp 2: Trèo lên'),
        steps: [
            t(
                'The flower is high up. Put a sentence together, and become what you imagine.',
                'Nụ hoa ở trên cao. Ghép câu "If I…" để biến thành thứ giúp Bu trèo lên.',
            ),
            t(
                'Nuts fall now and then. Step onto the bright tile with A and D.',
                'Lâu lâu hạt lại rơi. Bấm A, D để bước sang ô sáng mà né.',
            ),
        ],
    },
    3: {
        title: t(
            'Round 3: what it is sorry about',
            'Hiệp 3: Điều cái cây tiếc',
        ),
        steps: [
            t(
                'Help the tree to say what it is sorry about, then listen to its story.',
                'Nói giúp cái cây điều nó tiếc, rồi nghe nó kể và hiểu cho đúng.',
            ),
            t(
                'After a mistake leaves come down. Run to one of the big roots and hide.',
                'Nói sai thì lá đổ xuống. Chạy tới khúc rễ to hai bên gốc mà nấp.',
            ),
        ],
    },
    4: {
        title: t('Round 4: tell of a choice', 'Hiệp 4: Kể một lựa chọn'),
        steps: [
            t(
                'The tree has never heard how somebody decides. Tell it, in five sentences.',
                'Cây chưa từng nghe ai kể chuyện chọn lựa. Kể cho nó nghe bằng năm câu.',
            ),
            t(
                'Each time two sentences are there. Only one goes on with the story.',
                'Mỗi lần có hai câu, chỉ một câu kể tiếp được. Đọc to lên hoặc bấm số.',
            ),
            t(
                'Every right sentence opens the flower a little more.',
                'Mỗi câu đúng làm nụ hoa mở thêm một chút.',
            ),
        ],
    },
};
export const hints = {
    hide: t(
        'Leaves are coming! Hide at a big root!',
        'Lá sắp đổ xuống! Chạy tới khúc rễ to mà nấp!',
    ),
    hit: t(
        'The leaves have hit Bu: one shield less.',
        'Lá đổ trúng Bu, mất một lá che. Lần sau nấp sát rễ nhé.',
    ),
    nut: t(
        'A nut! Stand on the bright tile when they fall.',
        'Trúng hạt rồi! Lúc hạt rơi phải đứng trên ô sáng.',
    ),
    slow: t(
        'The tree gets restless. Which sentence goes on?',
        'Cây bắt đầu sốt ruột, lá rơi lác đác. Câu nào kể tiếp được nhỉ?',
    ),
    lost: t(
        'No shield left. Three short exercises, and the round begins again.',
        'Hết lá che rồi. Luyện ba câu ngắn rồi vào lại đúng hiệp này.',
    ),
    top: t(
        'You are at the flower! The tree begins to talk.',
        'Lên tới nụ hoa rồi! Cái cây bắt đầu kể chuyện của nó.',
    ),
    dodged: t(
        'The tree trusts you a little more now.',
        'Né được hết! Cái cây bắt đầu tin Bu. Giờ trèo lên gặp nụ hoa.',
    ),
    sorry: t(
        'It has never told that to anybody. Now it wants to hear your story.',
        'Nó chưa kể chuyện này với ai. Giờ nó muốn nghe chuyện của bạn.',
    ),
};
export const goals = {
    listen: (n: number) =>
        t(
            `Listen, and get to the safe place · ${n}/3`,
            `Nghe rồi chạy tới chỗ an toàn · ${n}/3`,
        ),
    climb: (n: number) =>
        t(`Climb up to the flower · ${n}/2`, `Trèo lên tới nụ hoa · ${n}/2`),
    sorry: (n: number) =>
        t(
            `Understand what the tree is sorry about · ${n}/2`,
            `Hiểu điều cái cây tiếc · ${n}/2`,
        ),
    topic: t('Choose what you want to tell about', 'Chọn chuyện để kể'),
    story: (n: number) =>
        t(
            `Tell the story of a choice · ${n}/5`,
            `Kể chuyện về một lựa chọn · ${n}/5`,
        ),
    hide: t('Hide at a big root!', 'Nấp vào khúc rễ to!'),
    practice: t('Practise, then go on', 'Luyện ba câu rồi vào lại'),
};
export const quest = t(
    'Help the Maybe Tree to decide',
    'Giúp Cây Chần Chừ dám nở hoa',
);
export const grammar = [
    {
        title: t('Always, or soon', 'Luôn đúng, hoặc sắp tới'),
        note: t(
            "If you stay near me, you'll be safe.",
            'If + hiện tại, rồi hiện tại (luôn đúng) hoặc will (sắp tới).',
        ),
    },
    {
        title: t('Only imagined', 'Chỉ là tưởng tượng'),
        note: t(
            "If I were lighter, the branch wouldn't break.",
            'If + quá khứ, would / could + động từ.',
        ),
    },
    {
        title: t('It did not happen', 'Đã qua mà không xảy ra'),
        note: t(
            'If I had bloomed, the birds would have come.',
            'If + had + V3, would have + V3. Tiếc thì: I wish + had + V3.',
        ),
    },
    {
        title: t('The story of a choice', 'Kể về một lựa chọn'),
        note: t(
            'I had to choose between … It was hard because … In the end, …',
            'Chọn gì, vì sao khó, kết quả, nếu đã không làm vậy, và lần sau.',
        ),
    },
];
export const ending = {
    title: t('The flower is open!', 'Hoa nở rồi!'),
    who: 'tree' as const,
    pose: 'happy' as const,
    known: [
        t(
            'The tree thought about every "if" for fifty years. Now it has decided.',
            'Cây nghĩ về mọi chữ "nếu" suốt năm mươi năm. Giờ nó đã dám chọn.',
        ),
        t(
            'Duy will study photography, and come home every Tết.',
            'Duy sẽ học chụp ảnh, và Tết nào cũng về.',
        ),
    ],
    open: [
        t(
            'Who gave the sixth piece of the ticket to the tree?',
            'Người khách nào đã đưa cái cây mảnh vé thứ sáu?',
        ),
    ],
    next: t(
        'On the back there is a gear: the Strange Factory.',
        'Mặt sau mảnh vé vẽ một bánh răng: Nhà Máy Lạ.',
    ),
};
