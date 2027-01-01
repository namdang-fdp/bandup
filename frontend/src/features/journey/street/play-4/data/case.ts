/**
 * What is said, asked and read. Everything that differs with the culprit is made from
 * `data/culprit.ts`: the papers, the camera, the note and the three conclusions.
 */
import { BLAMED } from '../../../data/cast';
import { CAMERA, DEDUCTIONS, note, STATEMENTS } from '../../../data/culprit';
import { levels } from '../../../data/levels';
import {
    SUSPECTS,
    type Line,
    type Suspect,
    type Text,
} from '../../../data/types';
import type { Question } from '../../logic/sentence';

const line = (who: Line['who'], en: string, vi: string): Line => ({
    who,
    en,
    vi,
});
const bu = (en: string, vi: string) => line('bu', en, vi);

/* The papers. `papers(culprit)` in `data/culprit.ts` has what is written on them. */

/** The time on each paper that is also on the tape. The message to Nam has a later one, too. */
export const PAPER_AT: Record<Suspect, (culprit: Suspect) => number> = {
    nam: () => 15,
    hoa: (culprit) => (culprit === 'hoa' ? 10 : 12),
    tu: () => 10,
};
/** The sentence of each statement that cannot be true if that one did it. */
export const CLAIM: Record<Suspect, Text> = {
    nam: STATEMENTS.nam[3],
    hoa: STATEMENTS.hoa[4],
    tu: STATEMENTS.tu[4],
};
export const noteOf = (culprit: Suspect): Text => ({
    en: note(culprit),
    vi: '',
});

/* The call: one voice on a bad line, the same in every game. */

const call = levels('nam')[11];
if (call.desk.type !== 'call') throw new Error('Lesson 12 has no call');
export const CALL: readonly Line[] = call.desk.lines;
/** Which lines are said at which of the four places. */
export const PARTS = [
    [0, 1],
    [2, 3],
    [4, 5],
    [6, 7],
] as const;
/** What Bu has to hear, by line. Without it the caller says that part again. */
export const KEYS: readonly { line: number; words: string }[] = [
    { line: 2, words: 'nine' },
    { line: 3, words: 'theatre' },
    { line: 3, words: 'back door' },
    { line: 5, words: 'candles' },
    { line: 6, words: "don't tell Bu" },
];

/* The sentences */

export const THINK = ['one', 'two', 'three'] as const;
export const FILL = ['nine', 'theatre', 'door', 'candles', 'tell'] as const;
export const QUESTIONS = ['camera', ...THINK, ...FILL] as const;
export type QuestionId = (typeof QUESTIONS)[number];
type Ask = Question<QuestionId> & {
    /** What is said in the end, when that is more than the pieces. */
    full?: Text;
};

const THINGS = SUSPECTS.map((who) => CAMERA[who]);

const camera = (culprit: Suspect): Ask => {
    const { thing, vi } = CAMERA[culprit];
    return {
        id: 'camera',
        item: { en: '8:12', vi: '8:12' },
        why: { en: 'What do you see?', vi: 'Bu thấy gì trong hình?' },
        meaning: `Mình thấy ${vi}.`,
        start: 'I can see a',
        end: '.',
        pieces: THINGS.map(({ thing }) => thing),
        answer: [thing],
        reply: bu(
            'I have seen that before. Tonight!',
            'Mình thấy thứ này rồi. Ngay tối nay!',
        ),
        wrong: [
            {
                line: bu(
                    'Hmm, no. The shape is wrong. Look again.',
                    'Không phải. Hình dáng không giống. Nhìn lại xem.',
                ),
            },
        ],
        page: 0,
    };
};

/** The pieces of the three conclusions. Put together they are the sentences of `DEDUCTIONS`. */
const PIECES: Record<
    Suspect,
    readonly {
        answer: readonly string[];
        /** In the order they lie there. */
        pieces: readonly string[];
    }[]
> = {
    nam: [
        {
            answer: ['He', "can't have", 'gone', 'straight to his customer'],
            pieces: [
                'gone',
                'must have',
                'straight to his customer',
                "can't have",
                'go',
                'He',
                "couldn't have",
            ],
        },
        {
            answer: ['He', 'must have', 'come back', "to Bu's house"],
            pieces: [
                "can't have",
                'came back',
                "to Bu's house",
                'He',
                'come back',
                'must have',
            ],
        },
        {
            answer: ['Mr. Tu', "can't have", 'been', 'at the door at 8:12'],
            pieces: [
                'be',
                "can't have",
                'at the door at 8:12',
                'must have',
                'Mr. Tu',
                'been',
                "couldn't have",
            ],
        },
    ],
    hoa: [
        {
            answer: ['She', "can't have", 'stayed', 'at home'],
            pieces: [
                'stayed',
                'must have',
                'at home',
                "can't have",
                'stay',
                'She',
                "couldn't have",
            ],
        },
        {
            answer: ['She', 'must have', 'gone out', 'in the rain'],
            pieces: [
                "can't have",
                'go out',
                'in the rain',
                'She',
                'gone out',
                'must have',
            ],
        },
        {
            answer: ['Nam', "can't have", 'been', 'at the door at 8:12'],
            pieces: [
                'be',
                "can't have",
                'at the door at 8:12',
                'must have',
                'Nam',
                'been',
                "couldn't have",
            ],
        },
    ],
    tu: [
        {
            answer: ['He', "can't have", 'been', 'in his booth'],
            pieces: [
                'been',
                'must have',
                'in his booth',
                "can't have",
                'be',
                'He',
                "couldn't have",
            ],
        },
        {
            answer: ['He', 'must have', 'walked', "to Bu's house"],
            pieces: [
                "can't have",
                'walk',
                "to Bu's house",
                'He',
                'walked',
                'must have',
            ],
        },
        {
            answer: ['Ms. Hoa', "can't have", 'been', 'at the door at 8:12'],
            pieces: [
                'be',
                "can't have",
                'at the door at 8:12',
                'must have',
                'Ms. Hoa',
                'been',
                "couldn't have",
            ],
        },
    ],
};

/** Bu looks at what the wrong sentence has made of the scene. */
const ODD: Record<Suspect, Line> = {
    nam: bu(
        'Straight to his customer? Then why is the customer so angry?',
        'Đi thẳng tới khách á? Vậy sao khách lại giận thế kia?',
    ),
    hoa: bu(
        'At home? Then who picked up the noodles?',
        'Ở nhà á? Vậy ai ra quán lấy mì?',
    ),
    tu: bu(
        'In his booth? Then why was nobody there?',
        'Ở trong chốt á? Vậy sao chẳng có ai ở đó?',
    ),
};
const WALKS = bu(
    "Then who took it? Parcels don't have legs!",
    'Vậy ai lấy? Gói hàng làm gì có chân!',
);
const TWICE = bu(
    'Nobody can be in two places at once!',
    'Không ai ở hai nơi cùng một lúc được!',
);
/** For a verb in the wrong form, and for pieces in the wrong order. */
const MUMBLE = bu(
    'Wait, that sounds strange. It already happened.',
    'Khoan, nghe lạ quá. Chuyện này đã xảy ra rồi mà.',
);

const think = (culprit: Suspect, n: 0 | 1 | 2): Ask => {
    const { answer, pieces } = PIECES[culprit][n];
    const full = DEDUCTIONS[culprit][n];
    const swapped = n === 1 ? "can't have" : 'must have';
    const verbs = pieces.filter(
        (piece) => !answer.includes(piece) && !/ have$/.test(piece),
    );
    return {
        id: THINK[n],
        item: [
            { en: 'the paper', vi: 'tờ giấy' },
            { en: '8:12', vi: '8:12' },
            { en: 'the note', vi: 'mẩu giấy lạ' },
        ][n],
        why: [
            {
                en: 'The story and the paper do not match. What does that mean?',
                vi: 'Lời kể và tờ giấy không khớp. Vậy nghĩa là sao?',
            },
            {
                en: 'The parcel was here. What happened?',
                vi: 'Gói hàng từng ở đây. Chuyện gì hẳn đã xảy ra?',
            },
            {
                en: 'Is the note true? Look at the other paper.',
                vi: 'Mẩu giấy nói thật không? Xem lại giấy tờ của người này.',
            },
        ][n],
        meaning: full.vi,
        full,
        end: '.',
        pieces,
        answer,
        also:
            n === 1
                ? undefined
                : [
                      answer.map((piece) =>
                          piece === "can't have" ? "couldn't have" : piece,
                      ),
                  ],
        reply: [
            bu('So that story is not true.', 'Vậy lời kể đó không đúng.'),
            bu(
                'So that is how my parcel left.',
                'Thì ra gói hàng của mình đi như thế.',
            ),
            bu(
                'So the note is a lie. Who wrote it?',
                'Vậy mẩu giấy nói dối. Ai viết nó?',
            ),
        ][n],
        wrong: [
            ...verbs.map((piece) => ({ piece, line: MUMBLE })),
            { piece: swapped, line: [ODD[culprit], WALKS, TWICE][n] },
            { line: MUMBLE },
        ],
        page: n === 1 ? 0 : 1,
    };
};

const fill = (
    id: QuestionId,
    start: string,
    rest: string | undefined,
    pieces: readonly string[],
    answer: string,
    meaning: string,
    wrong: readonly { piece: string; line: Line }[],
): Ask => ({
    id,
    item: { en: 'the call', vi: 'cuộc gọi' },
    why: { en: 'What did you hear?', vi: 'Bu đã nghe thấy gì?' },
    meaning,
    start,
    rest,
    end: '.',
    pieces,
    answer: [answer],
    reply: bu('Yes. I heard that.', 'Đúng rồi. Mình nghe thấy vậy.'),
    wrong,
    page: 2,
});

const heard: readonly Ask[] = [
    fill(
        'nine',
        'Everything has to be ready by',
        undefined,
        ['eight', 'ten', 'nine'],
        'nine',
        'Mọi thứ phải xong trước 9 giờ.',
        [
            {
                piece: 'eight',
                line: bu(
                    'Eight? That was an hour ago.',
                    'Tám giờ á? Qua cả tiếng rồi.',
                ),
            },
            {
                piece: 'ten',
                line: bu(
                    "Ten? I'll be asleep by then.",
                    'Mười giờ á? Lúc đó mình ngủ rồi.',
                ),
            },
        ],
    ),
    fill(
        'theatre',
        'Bring it to the',
        undefined,
        ['parcel shop', 'theatre', 'noodle stall'],
        'theatre',
        'Mang nó tới nhà hát.',
        [
            {
                piece: 'parcel shop',
                line: bu(
                    "The shop? There's nobody there.",
                    'Tiệm giao hàng á? Ở đó có ai đâu.',
                ),
            },
            {
                piece: 'noodle stall',
                line: bu(
                    "No, I'm just hungry.",
                    'Không, tại mình đói bụng thôi.',
                ),
            },
        ],
    ),
    fill(
        'door',
        'Use the',
        undefined,
        ['back door', 'front door', 'side gate'],
        'back door',
        'Đi cửa sau.',
        [
            {
                piece: 'front door',
                line: bu(
                    'The front door? That is no secret at all.',
                    'Cửa trước á? Thế thì còn gì bí mật.',
                ),
            },
            {
                piece: 'side gate',
                line: bu(
                    "What side gate? I can't see one.",
                    'Cổng bên nào? Mình có thấy đâu.',
                ),
            },
        ],
    ),
    fill(
        'candles',
        'Be careful with the',
        undefined,
        ['cameras', 'candles', 'cards'],
        'candles',
        'Cẩn thận mấy cây nến.',
        [
            {
                piece: 'cameras',
                line: bu(
                    'The cameras? They are all broken.',
                    'Camera á? Hỏng hết rồi còn đâu.',
                ),
            },
            {
                piece: 'cards',
                line: bu(
                    "Cards? They don't burn your fingers.",
                    'Lá bài á? Có làm bỏng tay đâu.',
                ),
            },
        ],
    ),
    {
        ...fill(
            'tell',
            'The caller told somebody',
            'Bu.',
            ["don't tell", 'not to tell', 'to not telling'],
            'not to tell',
            'Người gọi dặn ai đó đừng nói với Bu.',
            [
                {
                    piece: "don't tell",
                    line: bu(
                        'Those are the caller\'s own words. I need "told somebody..."',
                        'Đó là nguyên văn lời người gọi. Mình đang kể lại cơ mà.',
                    ),
                },
                {
                    piece: 'to not telling',
                    line: bu(
                        'Even I am confused now.',
                        'Giờ chính mình cũng rối luôn.',
                    ),
                },
            ],
        ),
        why: {
            en: 'The caller said: "Don\'t tell Bu." Now tell it yourself.',
            vi: 'Người gọi nói: "Don\'t tell Bu." Kể lại câu đó.',
        },
        reply: call.hook[0],
    },
];

const made = new Map<Suspect, readonly Ask[]>();
export function questions(culprit: Suspect): readonly Ask[] {
    const old = made.get(culprit);
    if (old) return old;
    const all = [
        camera(culprit),
        think(culprit, 0),
        think(culprit, 1),
        think(culprit, 2),
        ...heard,
    ];
    made.set(culprit, all);
    return all;
}
export const questionOf = (culprit: Suspect, id: QuestionId) =>
    questions(culprit).find((question) => question.id === id)!;
/** Whose shadow a conclusion is about. */
export const about = (culprit: Suspect, id: QuestionId): Suspect =>
    id === 'three' ? BLAMED[culprit] : culprit;

/* What is said */

/** On the street nobody says who wrote the note. */
const twoClues = levels('nam')[9].hook[2];
export const said = {
    start: bu(
        'Mr. Tu is asleep. And there is his gate book!',
        'Chú Tư ngủ rồi. Và sổ cổng của chú kia rồi!',
    ),
    who: line('tu', "Hm? Who's there?", 'Hửm? Ai đó?'),
    bill: line(
        'vendor',
        'Oh no, the bill! Catch it!',
        'Ối, tờ hoá đơn! Bắt lấy nó!',
    ),
    wind: bu('Hey! Come back!', 'Này! Quay lại đây!'),
    up: bu("It's too high. I have to jump!", 'Cao quá. Phải nhảy lên thôi!'),
    got: bu('Got you!', 'Bắt được rồi!'),
    dark: bu(
        'Nobody is here. But the computer is on.',
        'Chẳng có ai. Nhưng máy tính vẫn bật.',
    ),
    all: bu(
        "Three papers. Now let's see what really happened. There's a camera in the booth.",
        'Đủ ba tờ giấy. Giờ xem chuyện gì đã thật sự xảy ra. Trong chốt có camera.',
    ),
    past: bu(
        'Whoa! The rain has stopped... in the air!',
        'Ôi! Mưa đứng lại... giữa trời!',
    ),
    act: bu(
        'They are doing what they told me. But is it true?',
        'Họ làm đúng như lời đã kể. Nhưng có thật không?',
    ),
    fits: bu('It fits. That story is true.', 'Khớp rồi. Lời kể này đúng.'),
    breaks: bu(
        "It doesn't fit! Somebody left in the middle of this story.",
        'Không khớp! Có người đã bỏ đi giữa chừng câu chuyện.',
    ),
    look: bu(
        'The camera at my house works again at 8:12. Quick!',
        'Camera trước nhà mình chạy lại lúc 8:12. Nhanh lên!',
    ),
    noise: bu('No. That is not right.', 'Không, chưa đúng.'),
    read: bu(
        'Read it again. Who is it for, and what time does it say?',
        'Đọc lại đi. Giấy của ai, ghi mấy giờ?',
    ),
    letter: bu('A note? There is no name on it.', 'Mẩu giấy á? Không ghi tên.'),
    twoClues,
    slips: bu('The tape is slipping!', 'Băng đang trôi!'),
    why: levels('nam')[10].hook[0],
    yard: bu(
        'Wait. Who is that behind the theatre?',
        'Khoan. Ai ở sau nhà hát kia?',
    ),
    hush: bu(
        'Somebody is on the phone. I have to get closer.',
        'Có người đang gọi điện. Phải lại gần hơn.',
    ),
    seen: line('caller', "Who's there?", 'Ai đó?'),
    meow: bu('Meow.', 'Meo.'),
    cat: line('caller', 'Oh. Just a cat.', 'À. Con mèo thôi.'),
    again: line(
        'caller',
        'That cat again! Wait, I have to move.',
        'Lại con mèo đó! Khoan, để tôi ra chỗ khác.',
    ),
    repeat: line(
        'caller',
        "You can't hear me? I'll say it again.",
        'Không nghe thấy à? Để tôi nói lại.',
    ),
    gone: bu(
        'Gone! Quick, before I forget. What did I hear?',
        'Đi mất rồi! Nhanh, kẻo quên. Mình đã nghe thấy gì?',
    ),
    steps: bu('Footsteps! Hurry!', 'Có tiếng bước chân! Nhanh lên!'),
} satisfies Record<string, Line>;

/** Bu thinks aloud when nothing happens for a while. Only to be read. */
export const nudges = {
    book: bu(
        'I can turn the pages while he sleeps.',
        'Chú ngủ thì mình lật sổ. Chú tỉnh thì buông ra.',
    ),
    papers: bu(
        'The noodle stall and the shop are down the street.',
        'Còn quán mì và tiệm của Nam, ở phía bên trái.',
    ),
    tape: bu(
        'The camera is in the booth, next to Mr. Tu.',
        'Camera ở trong chốt, cạnh chú Tư.',
    ),
    past: bu(
        'Go to a shadow, turn the time, and try a paper.',
        'Tới cạnh một cái bóng, chỉnh giờ (Q, E), rồi bấm E để đặt giấy.',
    ),
    door: bu(
        'My door, at 8:12. I have to be there.',
        'Cửa nhà mình, lúc 8:12. Mình phải tới đó.',
    ),
    gate: bu(
        'The theatre is behind the gate next to the booth.',
        'Nhà hát ở sau cánh cổng cạnh chốt.',
    ),
    call: bu(
        'Stay behind something, and run when it thunders.',
        'Nấp sau đồ vật, và chạy lúc có sấm.',
    ),
} satisfies Record<string, Line>;

export type Goal =
    | 'papers'
    | 'bill'
    | 'tape'
    | 'past'
    | 'door'
    | 'camera'
    | 'think'
    | 'gate'
    | 'listen'
    | 'fill';
export const goals: Record<Goal, Text> = {
    papers: {
        en: 'Find three papers from tonight',
        vi: 'Tìm ba giấy tờ của tối nay',
    },
    bill: { en: 'Catch the bill!', vi: 'Bắt tờ hoá đơn!' },
    tape: {
        en: "Turn on the camera in Mr. Tu's booth",
        vi: 'Bật camera trong chốt chú Tư',
    },
    past: {
        en: 'Put each paper with the right person, at the right time',
        vi: 'Đặt mỗi tờ giấy đúng người, đúng giờ',
    },
    door: { en: "See Bu's door at 8:12", vi: 'Xem cửa nhà Bu lúc 8:12' },
    camera: { en: 'What is that?', vi: 'Cái gì kia?' },
    think: { en: 'What must have happened?', vi: 'Chuyện gì hẳn đã xảy ra?' },
    gate: { en: 'Go behind the theatre', vi: 'Ra phía sau nhà hát' },
    listen: {
        en: 'Listen to the call. Stay out of sight!',
        vi: 'Nghe cuộc gọi. Đừng để bị thấy!',
    },
    fill: { en: 'Write down what you heard', vi: 'Ghi lại điều vừa nghe' },
};

const explain = levels('nam')[10].warmup!.explain;
/** The pages of the notebook. */
export const grammar: readonly { title: Text; note: Text }[] = [
    {
        title: { en: 'must have + V3', vi: 'hẳn đã' },
        note: explain[0],
    },
    {
        title: { en: "can't have + V3", vi: 'không thể nào đã' },
        note: explain[1],
    },
    {
        title: { en: 'told somebody (not) to', vi: 'dặn ai (đừng) làm gì' },
        note: {
            en: '"Don\'t run!" → She told me not to run.',
            vi: 'Lời dặn kể lại bằng told + người + (not) to + động từ.',
        },
    },
];
