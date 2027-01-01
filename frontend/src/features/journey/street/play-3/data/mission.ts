/** What is said, carried and asked in chapter 3. */
import { LAN_LETTER } from '../../../data/levels';
import type { Line, Text } from '../../../data/types';
import type { Question as Asked } from '../../logic/sentence';

const line = (who: Line['who'], en: string, vi: string): Line => ({
    who,
    en,
    vi,
});
const bu = (en: string, vi: string) => line('bu', en, vi);
const hoa = (en: string, vi: string) => line('hoa', en, vi);
const tu = (en: string, vi: string) => line('tu', en, vi);
const lan = (en: string, vi: string) => line('lan', en, vi);
const auntie = (en: string, vi: string) => line('auntie', en, vi);
const vendor = (en: string, vi: string) => line('vendor', en, vi);
const uncle = (en: string, vi: string) => line('uncle', en, vi);

/** What you carry and tell somebody. */
export const CARRIED = ['left', 'music', 'secret', 'bed'] as const;
/** The word that the thunder swallows. */
export const TRACED = ['rumour', 'claim', 'deny', 'doubt'] as const;
export type CarriedId = (typeof CARRIED)[number];
export type TracedId = (typeof TRACED)[number];
export type QuestionId = CarriedId | TracedId;
export const ORDER: readonly QuestionId[] = [...CARRIED, ...TRACED];

type Giver = 'hoa' | 'tu';
/** Exactly what was said. It hangs over Bu's head, and the rain washes it away. */
export const originals: Record<
    CarriedId,
    { from: Giver; to: 'hoa' | 'tu' | 'lan'; round: number; line: Line }
> = {
    left: {
        from: 'hoa',
        to: 'tu',
        round: 0,
        line: hoa("I didn't leave the gate open.", 'Cô không để cổng mở.'),
    },
    music: {
        from: 'tu',
        to: 'hoa',
        round: 1,
        line: tu('Did you hear the music?', 'Cô có nghe tiếng nhạc không?'),
    },
    secret: {
        from: 'hoa',
        to: 'lan',
        round: 2,
        line: hoa("Please don't tell anyone.", 'Đừng nói với ai nhé.'),
    },
    bed: {
        from: 'hoa',
        to: 'lan',
        round: 2,
        line: hoa(
            'What time do you go to bed, Bu?',
            'Mấy giờ cháu đi ngủ, Bu?',
        ),
    },
};
/** What you carry at the same time. */
export const ROUNDS: readonly (readonly CarriedId[])[] = [
    ['left'],
    ['music'],
    ['secret', 'bed'],
];

type Question = Asked<QuestionId>;
/**
 * Reported speech, and which forms count.
 *
 * `left` and `music` are over and done with, so the verb goes back: `had` is the form to learn. The
 * past simple is taken too, because that is what people really say after `said` and `asked`. The
 * present is not: then it would be about every evening, not about this one.
 *
 * `secret` is a request: `asked you (not) to do`, and nothing else.
 *
 * `bed` is a habit that is still true while Bu reports it. So the verb may go back (`went`) or stay
 * (`go`). Turned round like a question (`do I go`) it is wrong either way.
 */
export const questions: Record<QuestionId, Question> = {
    left: {
        id: 'left',
        item: { en: 'for Mr. Tu', vi: 'cho chú Tư' },
        why: {
            en: 'Tell him what Ms. Hoa said about the gate.',
            vi: 'Kể lại cô Hoa đã nói gì về cái cổng.',
        },
        meaning: 'Cô ấy nói là cô ấy không để cổng mở.',
        start: 'She said she',
        rest: 'the gate open.',
        end: '.',
        pieces: ['had left', "doesn't leave", "hadn't left", "didn't leave"],
        answer: ["hadn't left"],
        also: [["didn't leave"]],
        reply: tu(
            "She hadn't? Hm. Then it was the wind.",
            'Không phải cô ấy à? Hừm. Vậy chắc là gió.',
        ),
        wrong: [
            {
                piece: 'had left',
                line: tu('She did? I knew it!', 'Cô ấy để mở à? Biết ngay mà!'),
            },
            {
                line: tu(
                    "She never does? I'm asking about tonight!",
                    'Không bao giờ á? Chú hỏi chuyện tối nay cơ mà!',
                ),
            },
        ],
        page: 0,
    },
    music: {
        id: 'music',
        item: { en: 'for Ms. Hoa', vi: 'cho cô Hoa' },
        why: {
            en: 'Tell her what Mr. Tu asked.',
            vi: 'Kể lại chú Tư đã hỏi gì.',
        },
        meaning: 'Chú ấy hỏi cô có nghe tiếng nhạc không.',
        end: '.',
        pieces: [
            'did you hear',
            'if you',
            'the wind',
            'He asked',
            'heard',
            'whether you',
            'the music',
            'had heard',
        ],
        answer: ['He asked', 'if you', 'had heard', 'the music'],
        also: [
            ['He asked', 'whether you', 'had heard', 'the music'],
            ['He asked', 'if you', 'heard', 'the music'],
            ['He asked', 'whether you', 'heard', 'the music'],
        ],
        reply: hoa(
            'The music? Yes! Every night this week.',
            'Tiếng nhạc à? Có chứ! Tuần này đêm nào cũng nghe.',
        ),
        wrong: [
            {
                piece: 'the wind',
                line: hoa(
                    "The wind? It's a storm! Of course I can hear the wind!",
                    'Gió á? Đang bão mà! Dĩ nhiên là cô nghe thấy gió!',
                ),
            },
            {
                line: hoa(
                    'What music? Is he asking me to dance?',
                    'Nhạc nào? Chú ấy mời cô nhảy à?',
                ),
            },
        ],
        page: 1,
    },
    secret: {
        id: 'secret',
        item: { en: 'for Lan · 1', vi: 'cho Lan · 1' },
        why: {
            en: 'Tell Lan what Ms. Hoa wants.',
            vi: 'Kể lại cô Hoa nhờ Lan điều gì.',
        },
        meaning: 'Cô ấy nhờ bạn đừng nói với ai.',
        end: '.',
        pieces: [
            'anyone',
            'to tell',
            'She asked',
            "don't tell",
            'you',
            'not to tell',
        ],
        answer: ['She asked', 'you', 'not to tell', 'anyone'],
        reply: lan(
            "Don't tell anyone what? I was listening to music!",
            'Đừng nói gì cơ? Nãy giờ mình nghe nhạc mà!',
        ),
        wrong: [
            {
                line: lan(
                    'So I should tell everyone?',
                    'Vậy là mình nên kể cho mọi người à?',
                ),
            },
        ],
        page: 2,
    },
    bed: {
        id: 'bed',
        item: { en: 'for Lan · 2', vi: 'cho Lan · 2' },
        why: {
            en: 'Tell Lan what Ms. Hoa asked you.',
            vi: 'Kể lại cô Hoa đã hỏi Bu điều gì.',
        },
        meaning: 'Cô ấy hỏi mình mấy giờ mình đi ngủ.',
        end: '.',
        pieces: [
            'I go',
            'what time',
            'do I go',
            'to bed',
            'She asked me',
            'I went',
        ],
        answer: ['She asked me', 'what time', 'I went', 'to bed'],
        also: [['She asked me', 'what time', 'I go', 'to bed']],
        reply: lan('Your bedtime? How strange!', 'Giờ đi ngủ á? Lạ ghê!'),
        wrong: [
            {
                line: lan(
                    "Do you go to bed now? It's only a quarter to nine!",
                    'Giờ bạn đi ngủ á? Mới chín giờ kém mười lăm mà!',
                ),
            },
        ],
        page: 1,
    },
    rumour: {
        id: 'rumour',
        item: { en: 'Auntie', vi: 'Dì' },
        why: {
            en: 'Thunder! Which word did you miss?',
            vi: 'Sấm to quá! Dì vừa nói chữ gì?',
        },
        meaning: 'Có tin đồn là nhà hát cũ bị ma ám.',
        start: "There's a",
        rest: 'that the old theatre is haunted.',
        end: '.',
        pieces: ['serious', 'rumour', 'accident'],
        answer: ['rumour'],
        reply: auntie(
            "There's a rumour that the old theatre is haunted.",
            'Có tin đồn là nhà hát cũ bị ma ám.',
        ),
        wrong: [
            {
                piece: 'accident',
                line: auntie(
                    'An accident? No! Nobody is hurt. People are talking!',
                    'Tai nạn á? Không! Có ai bị gì đâu. Người ta đồn với nhau thôi!',
                ),
            },
            {
                line: auntie(
                    'A serious what? Clean your ears, Bu!',
                    'Nghiêm trọng cái gì? Ngoáy tai đi, Bu!',
                ),
            },
        ],
        page: 3,
    },
    claim: {
        id: 'claim',
        item: { en: 'Noodle seller', vi: 'Cô bán mì' },
        why: {
            en: 'Thunder again! Which word did you miss?',
            vi: 'Lại sấm! Cô ấy vừa nói chữ gì?',
        },
        meaning: 'Vài người khẳng định đã nghe tiếng nhạc ban đêm.',
        start: 'Some people',
        rest: 'they have heard music at night.',
        end: '.',
        pieces: ['deny', 'pretend', 'claim'],
        answer: ['claim'],
        reply: vendor(
            'Some people claim they have heard music at night.',
            'Vài người khẳng định đã nghe tiếng nhạc ban đêm.',
        ),
        wrong: [
            {
                piece: 'deny',
                line: vendor(
                    "Deny it? No, no. They say it's true!",
                    'Chối á? Không, không. Họ bảo là thật mà!',
                ),
            },
            {
                line: vendor(
                    'Pretend? No! They really believe it.',
                    'Giả vờ á? Không! Họ tin thật đấy.',
                ),
            },
        ],
        page: 3,
    },
    deny: {
        id: 'deny',
        item: { en: 'Uncle', vi: 'Chú' },
        why: {
            en: 'That thunder! Which word did you miss?',
            vi: 'Cái tiếng sấm này! Chú vừa nói chữ gì?',
        },
        meaning: 'Chú Tư phủ nhận. Chú ấy bảo chỉ là gió thôi.',
        start: 'Mr. Tu',
        rest: "it. He says it's only the wind.",
        end: '.',
        pieces: ['claims', 'denies', 'assumes'],
        answer: ['denies'],
        reply: uncle(
            "Mr. Tu denies it. He says it's only the wind.",
            'Chú Tư phủ nhận. Chú ấy bảo chỉ là gió thôi.',
        ),
        wrong: [
            {
                piece: 'claims',
                line: uncle(
                    "Claims it? No! He says it isn't true.",
                    'Khẳng định á? Không! Chú ấy bảo không phải.',
                ),
            },
            {
                line: uncle(
                    'Assumes? No! He says no, no and no.',
                    'Cho là vậy á? Không! Chú ấy bảo không, không và không.',
                ),
            },
        ],
        page: 3,
    },
    doubt: {
        id: 'doubt',
        item: { en: 'Bu', vi: 'Bu' },
        why: {
            en: 'Only the wind? Say what you think.',
            vi: 'Chỉ là gió thôi á? Nói xem bạn nghĩ sao.',
        },
        meaning: 'Mình ngờ lắm. Gió đâu biết chơi piano.',
        start: 'I',
        rest: "that. The wind can't play the piano.",
        end: '.',
        pieces: ['assume', 'pretend', 'doubt'],
        answer: ['doubt'],
        reply: bu(
            'Then who puts up the posters?',
            'Vậy ai là người dán mấy tờ giấy này?',
        ),
        wrong: [
            {
                piece: 'assume',
                line: bu(
                    "No, wait. I don't believe it at all!",
                    'Khoan đã. Mình có tin chút nào đâu!',
                ),
            },
            {
                line: bu(
                    "No, wait. I'm not playing. I don't believe it!",
                    'Khoan đã. Mình có đùa đâu. Mình không tin!',
                ),
            },
        ],
        page: 3,
    },
};
export const isCarried = (id?: QuestionId): id is CarriedId =>
    CARRIED.some((each) => each === id);

/** What somebody says when you come to them. */
export const opens: Record<Exclude<QuestionId, 'bed' | 'doubt'>, Line> = {
    left: tu('Well? What did she say?', 'Sao? Cô ấy nói gì?'),
    music: hoa('Well? What did he say?', 'Sao? Chú ấy nói gì?'),
    secret: lan(
        'Oh, hi! My music was on. What did Ms. Hoa say?',
        'Ồ, chào bạn! Mình đang nghe nhạc. Cô Hoa nói gì thế?',
    ),
    rumour: auntie('Have you heard, Bu?', 'Nghe gì chưa, Bu?'),
    claim: vendor('Everybody knows it, Bu!', 'Ai chẳng biết, Bu!'),
    deny: uncle(
        "I'll tell you something, Bu.",
        'Chú kể cháu nghe cái này, Bu.',
    ),
};
/** Nobody waits for ever: once for every question. */
export const hurries: Record<'hoa' | 'tu' | 'lan', Line> = {
    hoa: hoa(
        'Quickly, Bu! My tea is getting cold.',
        'Nhanh lên, Bu! Trà của cô nguội mất.',
    ),
    tu: tu("I haven't got all night!", 'Chú không có cả đêm đâu!'),
    lan: lan("I'm still listening...", 'Mình vẫn đang nghe đây...'),
};
/** From the other end of the street, when you have told it wrong. */
export const shouts: Record<Giver, Line> = {
    hoa: hoa('I heard that!', 'Cô nghe thấy đấy nhé!'),
    tu: tu('I heard that!', 'Chú nghe thấy đấy nhé!'),
};
/** Who told them, after you have got the word. */
export const points = {
    rumour: auntie(
        'I heard it from the woman who sells noodles.',
        'Dì nghe từ cô bán mì.',
    ),
    claim: vendor(
        'Ask the man whose scooter is red.',
        'Hỏi cái chú có xe máy đỏ ấy.',
    ),
    deny: uncle(
        "I didn't start it! I read it on the wall.",
        'Không phải chú bắt đầu! Chú đọc trên tường.',
    ),
} as const;

/** The question of the chapter, and what each of its three parts tells you about it. */
export const QUEST: Text = {
    en: 'Who goes into the old theatre?',
    vi: 'Ai hay vào nhà hát cũ?',
};
export const found: readonly Text[] = [
    {
        en: 'There is music in the old theatre every night.',
        vi: 'Đêm nào cũng có tiếng nhạc trong nhà hát cũ.',
    },
    {
        en: 'The ghost is only a rumour. It began with a paper on the wall.',
        vi: 'Chuyện ma chỉ là tin đồn, bắt đầu từ một tờ giấy dán tường.',
    },
    {
        en: 'The one who puts up the papers comes from the theatre.',
        vi: 'Kẻ dán giấy là người từ trong nhà hát ra.',
    },
];

export const said = {
    quest: bu(
        'Somebody goes into the old theatre at night. Who is it?',
        'Có người ban đêm hay vào nhà hát cũ. Ai vậy nhỉ?',
    ),
    start: tu(
        'Somebody left my gate open! Ask Ms. Hoa.',
        'Ai đó để cổng của chú mở! Hỏi cô Hoa đi.',
    ),
    first: bu(
        'They are angry with each other. If I help them, they will tell me about the theatre.',
        'Hai người đang giận nhau. Mình giúp họ thì họ sẽ kể chuyện nhà hát.',
    ),
    shy: hoa(
        "He's so angry! Tell him this, please.",
        'Chú ấy giận quá! Nói với chú ấy thế này giúp cô.',
    ),
    back: tu('Now ask her this.', 'Giờ hỏi cô ấy câu này.'),
    peace: hoa(
        "It comes from the old theatre. And I'm not angry with him any more.",
        'Tiếng nhạc từ nhà hát cũ đấy. Mà cô hết giận chú ấy rồi.',
    ),
    both: hoa(
        'Lan hears it too. Tell Lan this.',
        'Lan cũng nghe thấy. Nói với Lan thế này.',
    ),
    also: hoa('Oh, and one more thing.', 'À, còn một chuyện nữa.'),
    runs: bu(
        'The rain is washing the words away!',
        'Mưa làm trôi mất chữ rồi!',
    ),
    gone: bu(
        "It's all gone! I have to remember it.",
        'Trôi hết rồi! Mình phải nhớ thôi.',
    ),
    sign: bu('Whoa! That was close!', 'Ối! Suýt nữa thì trúng!'),
    what: lan('And what did she ask you?', 'Thế cô ấy hỏi bạn gì?'),
    bedtime: bu(
        'Why does she want to know when I go to bed?',
        'Sao cô ấy lại muốn biết mình đi ngủ lúc nào?',
    ),
    calls: auntie('Bu! Did you read that?', 'Bu! Cháu đọc tờ đó chưa?'),
    ghost: bu(
        'A ghost? Who said that first?',
        'Ma á? Ai là người nói đầu tiên?',
    ),
    me: bu("Wait... That's me!", 'Khoan... Đó là mình mà!'),
    flowers: bu(
        'She sells flowers, not noodles.',
        'Cô này bán hoa, có phải bán mì đâu.',
    ),
    blue: bu(
        'His scooter is blue, not red.',
        'Xe chú này màu xanh, có phải đỏ đâu.',
    ),
    gotAway: bu('Gone! But what is this?', 'Biến mất rồi! Nhưng cái gì đây?'),
    smell: bu(
        'It smells of dust and old curtains. Like... a theatre.',
        'Nó có mùi bụi và rèm cũ. Giống như... nhà hát.',
    ),
    letter: tu(
        'A letter from a tenant. My eyes are tired, so read it for me.',
        'Thư của người thuê trọ. Chú mỏi mắt, đọc giúp chú.',
    ),
    three: bu(
        "Three people. Boxes. Balloons? This isn't a normal crime.",
        'Ba người. Hộp. Bóng bay? Đây không phải vụ trộm bình thường.',
    ),
} as const;

/** What the windows whisper. A rumour grows with everybody who tells it. Only to be read. */
export const whispers = [
    'A ghost?',
    "It's white!",
    'It has long ears!',
    'One ear is pink!',
    'It eats noodles!',
    'It wants my slippers!',
] as const;
/** When this one is out, Bu understands who the ghost is. */
export const MEETS_ITSELF = 4;

export type PosterId =
    'ghost' | 'lights' | 'weight' | 'sleeps' | 'eats' | 'rained';
/** Two for each stretch of the chase. Short, so you can read them while you run. */
export const posters: Record<PosterId, Text & { fact: boolean }> = {
    ghost: {
        en: 'A ghost took the parcel.',
        vi: 'Ma lấy gói hàng.',
        fact: false,
    },
    lights: {
        en: 'The lights were on at 8:05.',
        vi: 'Lúc 8:05 đèn đang sáng.',
        fact: true,
    },
    weight: {
        en: 'The box weighed 480 grams.',
        vi: 'Cái hộp nặng 480 gam.',
        fact: true,
    },
    sleeps: {
        en: 'Ms. Hoa never sleeps.',
        vi: 'Cô Hoa không bao giờ ngủ.',
        fact: false,
    },
    eats: {
        en: 'The theatre eats people.',
        vi: 'Nhà hát ăn thịt người.',
        fact: false,
    },
    rained: {
        en: "It rained at eight o'clock.",
        vi: 'Lúc tám giờ trời mưa.',
        fact: true,
    },
};
/** On the pole next to Lan. */
export const FIRST_POSTER = 'A GHOST took the parcel!';

/** Lan's letter, with the four things you may point at. */
export const letter: readonly Text[] = LAN_LETTER;
export const ASKED: Text = {
    en: 'What did the three people take into the theatre?',
    vi: 'Ba người mang gì vào nhà hát?',
};
export const phrases: readonly { text: string; reply?: Line }[] = [
    {
        text: 'the noise',
        reply: tu(
            'They took the noise in? In a bag?',
            'Họ mang tiếng ồn vào á? Bỏ trong túi à?',
        ),
    },
    {
        text: 'ten o’clock',
        reply: tu(
            "They took ten o'clock? That sounds heavy!",
            'Họ mang mười giờ vào á? Nghe nặng nhỉ!',
        ),
    },
    { text: 'boxes and balloons' },
    {
        text: 'refused to explain',
        reply: tu(
            "That's what they did. What did they take?",
            'Đó là việc họ làm. Thế họ mang gì?',
        ),
    },
];

/** Bu thinks aloud when nothing happens for a while. Only to be read. */
export const nudges = {
    gate: bu(
        "Ms. Hoa's door is down the street.",
        'Nhà cô Hoa ở dọc phố, phía tay trái.',
    ),
    roofs: bu("It's dry under the awnings.", 'Dưới mái hiên thì không ướt.'),
    poster: bu(
        "There's something on the lamp post.",
        'Có gì đó dán trên cột đèn.',
    ),
    chase: bu(
        'Only the rumours. The facts can stay.',
        'Chỉ xé tin đồn. Sự thật thì để lại.',
    ),
    card: bu('Something is on the ground.', 'Có gì đó dưới đất.'),
} as const;

/** The pages of the notebook. */
export const grammar: readonly { title: Text; note: Text }[] = [
    {
        title: { en: 'What somebody said', vi: 'Kể lại lời nói' },
        note: {
            en: '"I didn\'t see it." → He said he hadn\'t seen it.',
            vi: 'Chuyện đã qua thì động từ lùi một bước: had + V3.',
        },
    },
    {
        title: { en: 'What somebody asked', vi: 'Kể lại câu hỏi' },
        note: {
            en: '"Are you tired?" → He asked if I was tired. "Where do you live?" → She asked where I lived.',
            vi: 'Không đảo ngữ nữa: chủ ngữ rồi mới tới động từ. Câu hỏi có/không thì thêm if hoặc whether.',
        },
    },
    {
        title: { en: 'What somebody wants', vi: 'Kể lại lời nhờ' },
        note: {
            en: '"Please wait." → She asked me to wait. "Don\'t run!" → She told me not to run.',
            vi: 'asked / told + ai đó + to làm gì. Đừng làm thì not to.',
        },
    },
    {
        title: { en: 'Rumour words', vi: 'Từ về tin đồn' },
        note: {
            en: 'a rumour · to claim · to deny · to doubt · to assume · to pretend',
            vi: 'tin đồn · khẳng định (chưa chắc đúng) · phủ nhận · nghi ngờ · mặc định là đúng · giả vờ',
        },
    },
];

export const goals = {
    gate: { en: 'Talk to Ms. Hoa', vi: 'Nói chuyện với cô Hoa' },
    left: {
        en: 'Take her words to Mr. Tu. Stay under the roofs!',
        vi: 'Nhắn lời cô Hoa tới chú Tư. Đi dưới mái hiên kẻo ướt chữ!',
    },
    music: {
        en: 'Take his words to Ms. Hoa. Stay under the roofs!',
        vi: 'Nhắn lời chú Tư tới cô Hoa. Đi dưới mái hiên kẻo ướt chữ!',
    },
    secret: {
        en: 'Take both to Lan, by the pink awning',
        vi: 'Nhắn cả hai câu tới Lan, chỗ mái hiên hồng',
    },
    tell: { en: 'Tell it again in your own words', vi: 'Kể lại lời đó' },
    poster: {
        en: 'Read the paper on the lamp post',
        vi: 'Đọc tờ giấy trên cột đèn',
    },
    trace: {
        en: 'Who told the ghost story first? Ask around',
        vi: 'Ai đồn chuyện ma đầu tiên? Đi hỏi từng người',
    },
    word: { en: 'Which word was it?', vi: 'Chữ nào nhỉ?' },
    chase: {
        en: 'After the one with the papers! Tear down only the rumours',
        vi: 'Đuổi theo kẻ dán giấy! Chỉ xé tờ tin đồn',
    },
    card: { en: 'Look at what fell down', vi: 'Xem cái vừa rơi xuống' },
    letter: ASKED,
} satisfies Record<string, Text>;
