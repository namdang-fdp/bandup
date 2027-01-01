/** What is said in chapter 1, and why each answer is right or wrong. */
import type { Text } from '../../../data/types';
import type { Ask } from '../kit/ask';
import { bu, duy, lam, pip, tree } from '../kit/lines';

const t = (en: string, vi: string): Text => ({ en, vi });

export const said = {
    hello: [
        lam(
            'Hi there! Read the rules first. This forest is a bit different today.',
            'Chào em! Đọc luật trước nhé. Hôm nay rừng hơi khác.',
        ),
        bu("I'm looking for this tree.", 'Em đang tìm cái cây này.'),
        lam(
            "The Maybe Tree? It's on the hill. But the paths keep changing.",
            'Cây Chần Chừ hả? Nó ở trên đồi. Nhưng đường đi cứ đổi hoài.',
        ),
    ],
    out: bu(
        'So the rules always work. Good to know!',
        'Vậy là luật lúc nào cũng đúng. Hay ghê!',
    ),
    wet: bu(
        'My ticket is made of paper! Not this way.',
        'Vé của mình bằng giấy mà! Không đi lối này.',
    ),
    bees: lam('If you run, the bees will wake up.', 'Chạy thì ong sẽ thức.'),
    asks: lam("What's happening down there?", 'Dưới đó sao rồi?'),
    friend: pip(
        "A biscuit! I'm Pip. I like you. Don't tell anyone.",
        'Bánh quy! Mình là Pip. Mình thích bạn. Đừng kể ai nha.',
    ),
    camp: [
        duy(
            "You're real! I've been here for three days. I think.",
            'Bạn là thật! Mình ở đây ba ngày rồi. Chắc vậy.',
        ),
        bu(
            'Three days? Your phone says you came yesterday.',
            'Ba ngày? Điện thoại bạn ghi bạn mới tới hôm qua mà.',
        ),
    ],
    bridge: bu(
        'The bridge is gone. And this rope is burnt.',
        'Cầu mất rồi. Mà sợi dây này bị cháy.',
    ),
};

/** The board at the gate. Each rule is what one place in the tunnel needs. */
export type RuleId = 'whistle' | 'mushrooms' | 'vines';
export const RULES: Record<RuleId, Text> = {
    whistle: t(
        'If you whistle, the fireflies wake up.',
        'Huýt sáo thì đom đóm thức dậy.',
    ),
    mushrooms: t(
        'If you shine a light on the mushrooms, they close.',
        'Rọi đèn vào nấm thì nấm khép lại.',
    ),
    vines: t(
        'If you stand still, the vines let go.',
        'Đứng yên thì dây leo buông ra.',
    ),
};
export const ORDER: readonly RuleId[] = ['whistle', 'mushrooms', 'vines'];

export const SIGNS = {
    left: t(
        'If you go left, you will pass the bees.',
        'Đi trái thì sẽ ngang qua tổ ong.',
    ),
    middle: t(
        'If you go straight on, you will get wet.',
        'Đi thẳng thì sẽ bị ướt.',
    ),
    right: t(
        'If you go right, you will come back here.',
        'Đi phải thì sẽ quay lại đây.',
    ),
};

/** What Ms. Lam calls for each row of stones. */
export const calls = [
    lam('If a stone is green, it will move!', 'Viên xanh lá thì sẽ lăn!'),
    lam(
        "If you step on a small one, you'll slip!",
        'Bước lên viên nhỏ là trượt!',
    ),
    lam(
        "If you jump to the left, you'll land in the mud. If you jump to the right, you'll be fine!",
        'Nhảy qua trái là rơi vào bùn. Nhảy qua phải thì ổn!',
    ),
];

/** Why, after everything you do. */
export const why = {
    whistle: t(
        'You whistled, so the fireflies woke up. "If you whistle, the fireflies wake up" is always true: present and present.',
        'Huýt sáo thì đom đóm thức. Luật này lúc nào cũng đúng, nên cả hai vế đều ở hiện tại.',
    ),
    closed: t(
        'Your torch is on, and "if you shine a light on the mushrooms, they close".',
        'Đèn pin còn bật, mà "shine a light on the mushrooms" thì "they close": nấm khép lại.',
    ),
    mushrooms: t(
        'No light, so the mushrooms stay open. The rule works again.',
        'Không rọi đèn thì nấm không khép. Luật lại đúng lần nữa.',
    ),
    pulled: t(
        'You pulled, so the vines hold on. Read the last rule once more.',
        'Càng giật thì dây càng quấn. Đọc lại luật cuối nhé.',
    ),
    vines: t(
        '"If you stand still, the vines let go." You did nothing at all, and it worked!',
        '"Stand still" là đứng yên. Không bấm gì hết thì dây tự buông!',
    ),
    dark: t(
        'Too dark to go on. Which rule brings light?',
        'Tối quá, đèn pin chỉ soi được vài bước. Luật nào gọi được ánh sáng tới?',
    ),
    left: t(
        'Bees are fine, as long as nobody wakes them. This way stays dry.',
        '"You will pass the bees": chỉ đi ngang tổ ong, vé không ướt. Chọn đúng rồi!',
    ),
    middle: t(
        '"You will get wet" is what happened. A paper ticket needs another way.',
        '"You will get wet": đi thẳng thì bị ướt, đúng như bảng nói.',
    ),
    right: t(
        '"You will come back here", and here you are again.',
        '"You will come back here": đi phải thì quay lại đúng chỗ này.',
    ),
    ran: t(
        'You ran, and the bees woke up. Walk past them: do not hold Shift.',
        '"If you run, the bees will wake up": Bu chạy nên ong thức. Đi bộ thôi, đừng giữ Shift.',
    ),
    walked: t(
        'You walked, so the bees are still asleep.',
        'Bu đi bộ nên ong vẫn ngủ. Câu có "will" nói chuyện sắp xảy ra.',
    ),
    row: [
        t(
            'The grey stone is not green, so it stays where it is.',
            'Chỉ viên "green" mới lăn. Viên xám đứng yên.',
        ),
        t(
            'You slip on a small one. The big one holds you.',
            '"Small one" thì trượt, nên bước lên viên to.',
        ),
        t(
            '"If you jump to the right, you\'ll be fine!"',
            '"Jump to the right, you\'ll be fine": nhảy qua phải là ổn.',
        ),
    ],
    fell: [
        t(
            'That one was green, and it moved. Look for another colour.',
            'Viên đó màu xanh lá nên nó lăn: "it will move". Tìm viên màu khác.',
        ),
        t(
            'That was a small one: "you\'ll slip". Look at the sizes.',
            'Viên đó nhỏ nên Bu trượt: "you\'ll slip". Nhìn cỡ đá nhé.',
        ),
        t(
            'To the left there is mud. Listen for the side that is fine.',
            'Bên trái là bùn: "you\'ll land in the mud". Nghe xem bên nào "fine".',
        ),
    ],
    flooded: t(
        'The stone in the middle is under water. Left or right?',
        'Viên ở giữa ngập mất rồi. Trái hay phải?',
    ),
    drained: t(
        'Ms. Lam has let some water out. Go on from here.',
        'Cô Lam vừa xả bớt nước. Nhảy tiếp từ chỗ này nhé.',
    ),
    listens: t(
        'This stump listens. What you promise with "If" comes true right away.',
        'Gốc cây này biết nghe. Nói "nếu… thì…" với nó, rừng làm theo ngay.',
    ),
};

const WILL = t(
    'The condition is in the present, the result has "will": it has not happened yet.',
    'Chuyện chưa xảy ra: vế "If" ở hiện tại, vế kết quả dùng "will".',
);
const NOT_YET = t(
    'It has not happened yet, so the past does not fit.',
    'Chuyện này chưa xảy ra, nên không dùng quá khứ. Cần mảnh có "will".',
);

export type AskId = 'branch' | 'pip' | 'lam';
export const asks: Record<AskId, Ask> = {
    branch: {
        id: 'branch',
        to: { who: 'tree', pose: 'confused', wrong: 'surprised' },
        item: t('to the stump', 'nói với gốc cây'),
        why: t(
            'Its branch is long enough to be a bridge. Promise to give it back.',
            'Cành cây đủ dài để làm cầu. Hứa sẽ trả lại để mượn nó.',
        ),
        pieces: [
            "I'll bring it back",
            'If',
            'I brought it back',
            'you lend me a branch',
        ],
        answer: ['If', 'you lend me a branch', "I'll bring it back"],
        also: [["I'll bring it back", 'If', 'you lend me a branch']],
        meaning: 'Cho mình mượn một cành thì mình sẽ trả lại.',
        wrong: [
            {
                pieces: ['I brought it back'],
                line: tree(
                    "You brought it back? You haven't taken it yet!",
                    'Trả rồi á? Đã mượn đâu!',
                ),
                why: NOT_YET,
            },
        ],
        because: WILL,
        page: 1,
    },
    pip: {
        id: 'pip',
        to: { who: 'pip', pose: 'smirk', wrong: 'sad' },
        item: t('a biscuit', 'bánh quy'),
        why: t(
            'A squirrel sits in your way. Offer your biscuit for the way.',
            'Sóc ngồi chắn giữa cầu. Đổi bánh quy lấy lối đi.',
        ),
        pieces: [
            'I gave you a biscuit',
            'you let me pass',
            "I'll give you a biscuit",
            'If',
        ],
        answer: ['If', 'you let me pass', "I'll give you a biscuit"],
        also: [["I'll give you a biscuit", 'If', 'you let me pass']],
        meaning: 'Cho mình đi qua thì mình sẽ cho bạn một cái bánh quy.',
        reply: said.friend,
        wrong: [
            {
                pieces: ['I gave you a biscuit'],
                line: pip(
                    'You gave me one? My paws are empty!',
                    'Cho rồi á? Tay mình trống trơn nè!',
                ),
                why: NOT_YET,
            },
        ],
        because: t(
            'A deal about the next moment: "If" with the present, then "will".',
            'Một lời hứa cho lúc tới: "If you let…" ở hiện tại, rồi "I\'ll give…".',
        ),
        page: 1,
        aloud: [
            "If you let me pass, I'll give you a biscuit.",
            "If you follow me, I'll give you a map.",
            "If you wait here, I'll bring you some water.",
        ],
    },
    lam: {
        id: 'lam',
        to: { who: 'lam', pose: 'worried', wrong: 'calm' },
        item: t('on the radio', 'qua bộ đàm'),
        why: t(
            'Ms. Lam can open the dam. Warn her: it rains, and the water rises.',
            'Cô Lam mở được cửa đập. Báo cho cô biết chuyện sắp tới nếu mưa không tạnh.',
        ),
        pieces: [
            'the stream covered the path',
            "the rain doesn't stop",
            'If',
            'the stream will cover the path',
        ],
        answer: [
            'If',
            "the rain doesn't stop",
            'the stream will cover the path',
        ],
        also: [
            ['the stream will cover the path', 'If', "the rain doesn't stop"],
        ],
        meaning: 'Mưa mà không tạnh thì suối sẽ ngập mất lối đi.',
        wrong: [
            {
                pieces: ['the stream covered the path'],
                line: lam(
                    'It has covered the path already? I can still see it!',
                    'Ngập rồi á? Cô vẫn thấy đường mà!',
                ),
                why: NOT_YET,
            },
        ],
        because: t(
            'A warning: "doesn\'t stop" after "If", and "will cover" for what comes.',
            'Lời báo trước: sau "If" là "doesn\'t stop", chuyện sắp tới là "will cover".',
        ),
        page: 1,
    },
};
export const ASKS: readonly AskId[] = ['branch', 'pip', 'lam'];

export const goals = {
    lam: t('Talk to the forest ranger', 'Nói chuyện với cô kiểm lâm'),
    board: t('Read the rules of the forest', 'Đọc bảng luật của rừng'),
    cave: t('Get through the dark tunnel', 'Qua hang cây tối'),
    gates: t(
        'Choose a way that keeps the ticket dry',
        'Chọn lối đi để vé không bị ướt',
    ),
    bees: t('Get past the bees', 'Đi qua chỗ tổ ong'),
    stream: t('Find a way over the stream', 'Tìm cách qua suối'),
    island: t('Cross the small island', 'Đi tiếp qua cù lao'),
    stones: t(
        'Cross before the water covers the stones!',
        'Qua suối trước khi nước ngập đá!',
    ),
    duy: t(
        'Somebody is camping there. Say hello',
        'Có người cắm trại. Lại chào đi',
    ),
    bridge: t('Look at the bridge to the hill', 'Xem cây cầu lên đồi'),
};
export const quest = t(
    'The tree on the back of the ticket',
    'Cái cây vẽ sau mảnh vé',
);

export const grammar = [
    {
        title: t('A rule that is always true', 'Luật luôn đúng'),
        note: t(
            'If you whistle, the fireflies wake up.',
            'If + hiện tại, hiện tại. Lúc nào làm vậy cũng ra vậy.',
        ),
    },
    {
        title: t('What will happen', 'Chuyện sắp tới'),
        note: t(
            "If you let me pass, I'll give you a biscuit.",
            'If + hiện tại, will + động từ. Không đặt "will" ngay sau "If".',
        ),
    },
    {
        title: t('The other way round', 'Đổi chỗ hai vế'),
        note: t(
            "I'll bring it back if you lend me a branch.",
            'Vế "If" đứng sau cũng được, khi đó không cần dấu phẩy.',
        ),
    },
];
export const ending = {
    title: t('Over the stream!', 'Qua suối rồi!'),
    who: 'duy' as const,
    pose: 'tired' as const,
    known: [
        t(
            'This forest has rules, and they work.',
            'Rừng này có luật, và luật luôn đúng.',
        ),
        t('The Maybe Tree is on the hill.', 'Cây Chần Chừ ở trên đồi.'),
    ],
    open: [
        t('Who burnt the rope of the bridge?', 'Ai làm cháy dây cầu?'),
        t(
            'Why does Duy think he has been here for three days?',
            'Vì sao Duy tưởng mình đã ở đây ba ngày?',
        ),
    ],
    next: t(
        'You need a rope for the bridge, a light for the evening, and honey so that Pip talks. Mrs. Bay has all three.',
        'Cần dây để nối cầu, đèn vì trời sắp tối, mật ong để Pip chịu nói. Bà Bảy có cả ba.',
    ),
};
