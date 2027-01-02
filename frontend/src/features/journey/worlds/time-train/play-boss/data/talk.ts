/** The boss, word for word from the script. */
import type { Exercise } from '../../../../data/lesson';
import type { Line, Text } from '../../../../data/types';
import type { Ask, Pick } from '../../place/logic/ask';
import { lesson as second } from '../../lesson-2';
import { lesson as third } from '../../lesson-3';
import { lesson as fourth } from '../../lesson-4';

export const said = {
    nobody: {
        who: 'hourglass',
        en: 'Nobody has ever finished reading before I turned.',
        vi: 'Chưa ai đọc xong trước khi ta lật.',
    },
    fast: {
        who: 'bu',
        en: "Then I'll read fast.",
        vi: 'Vậy tôi sẽ đọc nhanh.',
    },
    seen: {
        who: 'hourglass',
        en: 'I have seen that one before.',
        vi: 'Giờ đó ta thấy rồi.',
    },
    night: {
        who: 'hourglass',
        en: "Five o'clock again. Good night.",
        vi: 'Lại năm giờ rồi. Chúc ngủ ngon.',
    },
    nice: {
        who: 'hourglass',
        en: "5:41? I've never been here before. It's nice.",
        vi: '5:41 à? Ta chưa tới đây bao giờ. Dễ chịu đấy.',
    },
    ticket: {
        who: 'bu',
        en: 'Mr. Quang, your ticket, please.',
        vi: 'Chú Quang, cho cháu xem vé ạ.',
    },
    window: {
        who: 'quang',
        en: 'Here it is. Window seat.',
        vi: 'Đây. Ghế cạnh cửa sổ.',
    },
    sea: { who: 'an', en: 'Look! The sea!', vi: 'Nhìn kìa! Biển!' },
    louder: {
        who: 'quang',
        en: "It's louder than the picture.",
        vi: 'Nó ồn hơn trong ảnh.',
    },
    smile: {
        who: 'khoa',
        en: "Everybody, smile! I've waited all day for this photo.",
        vi: 'Mọi người cười lên! Mình đợi cả ngày để chụp tấm này đấy.',
    },
    piece: {
        who: 'bu',
        en: "There was something else behind the clock. It's another piece of the ticket!",
        vi: 'Sau đồng hồ còn một thứ nữa. Một mảnh vé khác!',
    },
    didnt: {
        who: 'quang',
        en: "I didn't put it there.",
        vi: 'Chú không để nó ở đó.',
    },
    apple: {
        who: 'bu',
        en: "There's a tiny apple on the back.",
        vi: 'Mặt sau có quả táo bé xíu.',
    },
    tiny: {
        who: 'an',
        en: "Bu... that apple isn't tiny!",
        vi: 'Bu ơi... quả táo kia đâu có bé!',
    },
} as const satisfies Record<string, Line>;

/* 1. Read, then do */

export type SpotId =
    | 'green'
    | 'red'
    | 'top2'
    | 'behind2'
    | 'behind1'
    | 'whole'
    | 'broken'
    | 'kitchen'
    | 'blue'
    | 'wet'
    | 'floor';
export type Paper = {
    en: string;
    vi: string;
    word: Text;
    right: SpotId;
    /** What comes of each place, and why. */
    spots: Partial<Record<SpotId, Text>>;
};
export const PAPERS: readonly Paper[] = [
    {
        en: 'The cook has locked the green door. Use the other one, but not before the whistle.',
        vi: 'Đầu bếp đã khoá cửa xanh. Đi cửa kia, nhưng đừng đi trước tiếng còi.',
        word: { en: 'Open', vi: 'Mở cửa' },
        right: 'red',
        spots: {
            red: {
                en: '“The other one” is the red door, and the whistle has blown.',
                vi: '“The other one” là cửa đỏ, và còi đã thổi rồi nên đi được.',
            },
            green: {
                en: '“Has locked the green door”: it is still locked now.',
                vi: '“Has locked the green door”: cửa xanh đã khoá, tới giờ vẫn khoá.',
            },
        },
    },
    {
        en: 'I was sitting at table two when I lost my key. It fell behind me.',
        vi: 'Tôi đang ngồi ở bàn hai thì mất chìa khoá. Nó rơi ra sau lưng.',
        word: { en: 'Look here', vi: 'Tìm ở đây' },
        right: 'behind2',
        spots: {
            behind2: {
                en: '“I was sitting at table two” and “behind me”: behind the chair of table two.',
                vi: '“Was sitting at table two” + “behind me”: sau ghế ở bàn hai. Chìa khoá đây rồi!',
            },
            top2: {
                en: 'The right table, but the key “fell behind me”. It is not on the table.',
                vi: 'Đúng bàn hai, nhưng “it fell behind me” là rơi ra sau lưng, không nằm trên bàn.',
            },
            behind1: {
                en: 'Behind the chair, yes, but this is table one.',
                vi: 'Đúng là sau ghế, nhưng đây là bàn một. Câu viết “table two”.',
            },
        },
    },
    {
        en: "We had three lamps. One has broken, and I've just taken one to the kitchen. Turn on the last one.",
        vi: 'Ta có ba cái đèn. Một cái hỏng, và tôi vừa mang một cái vào bếp. Bật cái còn lại.',
        word: { en: 'Turn on', vi: 'Bật đèn' },
        right: 'whole',
        spots: {
            whole: {
                en: 'Three lamps, without the broken one and the one in the kitchen: this is the last one.',
                vi: 'Ba cái, trừ cái hỏng, trừ cái vừa mang vào bếp: còn đúng cái này là “the last one”.',
            },
            broken: {
                en: '“One has broken”: this one does not work any more.',
                vi: '“One has broken”: cái này hỏng rồi, không bật được.',
            },
            kitchen: {
                en: '“I’ve just taken one to the kitchen”: that is this one. You need the last one.',
                vi: '“I’ve just taken one to the kitchen”: là cái này. Cần bật cái còn lại cơ.',
            },
        },
    },
    {
        en: "Wait on the blue carpet. We washed the red one this morning, and it hasn't dried yet.",
        vi: 'Đợi trên thảm xanh. Sáng nay bọn tôi giặt cái đỏ, và nó chưa khô.',
        word: { en: 'Wait here', vi: 'Đợi ở đây' },
        right: 'blue',
        spots: {
            blue: {
                en: '“Wait on the blue carpet”: here it is, and it is dry.',
                vi: '“Wait on the blue carpet”: đợi trên thảm xanh, chỗ này khô ráo.',
            },
            wet: {
                en: '“It hasn’t dried yet”: the red one is still wet.',
                vi: '“It hasn’t dried yet”: thảm đỏ chưa khô, đứng vào là ướt.',
            },
            floor: {
                en: '“On the blue carpet”, not on the floor.',
                vi: '“On the blue carpet” là trên thảm xanh, không phải trên sàn.',
            },
        },
    },
];
export const early: Text = {
    en: 'The right door, but “not before the whistle”. Wait until it blows.',
    vi: 'Đúng cửa rồi, nhưng “not before the whistle”: phải đợi còi thổi xong mới đi.',
};

/* 2. What happened first? */

export const PAGE = {
    en: 'When Khoa arrived at the station, the train had already left. He had gone back home to get his camera, and the train had left while he was looking for it. He bought a cup of tea and sat down. While he was drinking it, he took a photo of an old clock. That evening he looked at the photo again. The clock had no hands!',
    vi: 'Khi Khoa tới ga thì tàu đã đi mất. Anh đã quay về nhà lấy máy ảnh, và tàu chạy trong lúc anh đang tìm. Anh mua cốc trà rồi ngồi xuống. Đang uống thì anh chụp một cái đồng hồ cũ. Tối đó anh xem lại tấm ảnh. Đồng hồ không có kim!',
};
export type CardId = 'home' | 'left' | 'arrived' | 'photo' | 'hands';
/** In the order it happened. */
export const ORDER: readonly CardId[] = [
    'home',
    'left',
    'arrived',
    'photo',
    'hands',
];
/** As the cards lie there. */
export const DECK: readonly CardId[] = [
    'arrived',
    'hands',
    'left',
    'photo',
    'home',
];
export const cards: Record<CardId, Text & { note: Text }> = {
    home: {
        en: 'Khoa went back home',
        vi: 'Khoa quay về nhà',
        note: {
            en: '“He had gone back home”: had + past participle, so before all the rest.',
            vi: '“He had gone back home” dùng had + V3: việc này có trước, trước cả lúc tàu chạy.',
        },
    },
    left: {
        en: 'The train left',
        vi: 'Tàu chạy',
        note: {
            en: 'The train had left while he was looking for the camera: after he got home, before he arrived at the station.',
            vi: '“The train had left while he was looking for it”: tàu chạy lúc anh đang ở nhà tìm máy ảnh, trước khi anh tới ga.',
        },
    },
    arrived: {
        en: 'Khoa arrived at the station',
        vi: 'Khoa tới ga',
        note: {
            en: '“When he arrived, the train had already left”: first the train, then Khoa.',
            vi: '“When Khoa arrived, the train had already left”: tàu đi trước, Khoa tới sau.',
        },
    },
    photo: {
        en: 'He took a photo',
        vi: 'Anh chụp một tấm ảnh',
        note: {
            en: 'He took the photo while he was drinking tea at the station, so after he arrived.',
            vi: '“While he was drinking it, he took a photo”: anh chụp lúc ngồi uống trà ở ga, tức là sau khi tới ga.',
        },
    },
    hands: {
        en: 'He saw that the clock had no hands',
        vi: 'Anh thấy đồng hồ không có kim',
        note: {
            en: '“That evening he looked at the photo again”: the last thing of the day.',
            vi: '“That evening he looked at the photo again”: tối đó mới xem lại ảnh, nên đây là việc cuối cùng.',
        },
    },
};
export const ordered: Text = {
    en: 'The story begins with the station, but “had gone” and “had left” tell what was before.',
    vi: 'Bài kể từ lúc tới ga, nhưng “had gone” và “had left” cho biết hai chuyện có trước đó. Đúng thứ tự rồi!',
};

/* 3. The running floor */

export type Gate = {
    /** Before the gap, and after it. */
    en: readonly [string, string];
    vi: string;
    answer: string;
    others: readonly [string, string];
    why: Text;
    wrong: Text;
};
export const GATES: readonly Gate[] = [
    {
        en: ['Mr. Quang', "on this train for thirty years. He's still here!"],
        vi: 'Chú Quang làm trên tàu này ba mươi năm rồi. Chú vẫn ở đây!',
        answer: 'has worked',
        others: ['is working', 'works'],
        why: {
            en: 'From then until now, “for thirty years”: has worked.',
            vi: '“For thirty years” và tới giờ vẫn còn: has worked.',
        },
        wrong: {
            en: 'It began thirty years ago and still goes on.',
            vi: 'Chuyện bắt đầu ba mươi năm trước và còn tới giờ. Cần “has” + V3.',
        },
    },
    {
        en: ['An was feeding Pebble when the lights', 'out.'],
        vi: 'An đang cho Pebble ăn thì đèn tắt.',
        answer: 'went',
        others: ['go', 'gone'],
        why: {
            en: 'The short thing that came in the middle: went.',
            vi: 'Đang làm thì có việc xen vào: việc xen vào dùng quá khứ đơn “went”.',
        },
        wrong: {
            en: 'It is in the past, and there is no have or had before it.',
            vi: 'Chuyện ở quá khứ, phía trước lại không có have hay had. Cần quá khứ đơn của “go”.',
        },
    },
    {
        en: ['Ms. Vy fell because she', 'on a screw.'],
        vi: 'Chị Vy ngã vì đã trượt phải con ốc.',
        answer: 'had slipped',
        others: ['has slipped', 'slips'],
        why: {
            en: 'She slipped before she fell: had slipped.',
            vi: 'Trượt trước, ngã sau: việc trước dùng “had slipped”.',
        },
        wrong: {
            en: '“Fell” is in the past, and this was before it.',
            vi: '“Fell” đã là quá khứ, mà việc này còn trước đó nữa. Cần “had” + V3.',
        },
    },
    {
        en: ['I', 'that picture yesterday.'],
        vi: 'Hôm qua mình đã thấy bức ảnh đó.',
        answer: 'saw',
        others: ['have seen', 'seen'],
        why: {
            en: '“Yesterday” is a finished time: saw.',
            vi: '“Yesterday” là lúc đã xong, nên dùng quá khứ đơn “saw”.',
        },
        wrong: {
            en: '“Yesterday” does not go with have, and “seen” does not stand alone.',
            vi: 'Có “yesterday” thì không dùng “have”, còn “seen” không đứng một mình được.',
        },
    },
    {
        en: ['Has the train arrived', '?'],
        vi: 'Tàu tới chưa?',
        answer: 'yet',
        others: ['ever', 'ago'],
        why: {
            en: 'At the end of such a question: yet.',
            vi: 'Hỏi “... chưa?” thì cuối câu là “yet”.',
        },
        wrong: {
            en: 'You ask whether it is here by now.',
            vi: 'Câu này hỏi “tới chưa”. “Ever” là đã từng, “ago” là cách đây.',
        },
    },
    {
        en: ['What', 'you doing at 5:20?'],
        vi: 'Lúc 5:20 bạn đang làm gì?',
        answer: 'were',
        others: ['did', 'have'],
        why: {
            en: '“Doing” at a time in the past: were you doing.',
            vi: 'Hỏi việc đang làm dở vào một lúc trong quá khứ: were you doing.',
        },
        wrong: {
            en: 'With “doing” you need a form of be.',
            vi: 'Có “doing” ở sau thì phía trước phải là “were”.',
        },
    },
];
export const fullOf = ({ en: [before, after], answer }: Gate) =>
    `${before} ${answer}${after === '?' ? '' : ' '}${after}`;
/** In the lanes, from the far one to the near one: another order after every try. */
export const lanesOf = (gate: number, tries: number): readonly string[] => {
    const { answer, others } = GATES[gate];
    const all = [others[0], answer, others[1]];
    const by = (gate * 2 + tries) % 3;
    return [...all.slice(by), ...all.slice(0, by)];
};

/* 4. The letter */

export const LETTER = {
    en: [
        'Dear passengers,',
        'This is my last trip. I started this job when I was twenty-five, and I have worked on this line for thirty years. I have heard a thousand stories about the sea, but I have never seen it. The train always left before I had time to walk to the beach. Last week I bought a ticket for myself for the first time. Then I got scared, and I hid it behind the clock. Please forgive me for this long day.',
        'Quang',
    ],
    vi: [
        'Các hành khách thân mến,',
        'Đây là chuyến cuối của tôi. Tôi bắt đầu công việc này năm hai mươi lăm tuổi, và đã làm trên tuyến này ba mươi năm. Tôi đã nghe cả ngàn câu chuyện về biển, nhưng chưa bao giờ thấy biển. Tàu luôn chạy trước khi tôi kịp đi bộ ra bãi. Tuần trước, lần đầu tiên tôi mua một cái vé cho chính mình. Rồi tôi sợ, và giấu nó sau cái đồng hồ. Mong mọi người tha lỗi cho tôi vì ngày dài này.',
        'Quang',
    ],
};
const about: Text = { en: 'About the letter', vi: 'Về lá thư' };
export const questions: readonly Pick[] = [
    {
        id: 'old',
        asked: about,
        why: {
            en: 'How old is Mr. Quang now?',
            vi: 'How old is Mr. Quang now?',
        },
        options: [
            {
                en: 'Thirty',
                vi: 'Ba mươi',
                note: {
                    en: 'Thirty is how many years he has worked. He was twenty-five when he started.',
                    vi: '“For thirty years” là số năm chú đã làm việc, không phải tuổi.',
                },
            },
            {
                en: 'Fifty-five',
                vi: 'Năm mươi lăm',
                right: true,
                note: {
                    en: 'Started at twenty-five, and thirty years since then: fifty-five.',
                    vi: 'Bắt đầu lúc 25 tuổi, làm đã 30 năm: 25 + 30 = 55. Chú sắp nghỉ hưu.',
                },
            },
            {
                en: 'Twenty-five',
                vi: 'Hai mươi lăm',
                note: {
                    en: '“When I was twenty-five” is when he started.',
                    vi: '“When I was twenty-five” là lúc chú mới vào nghề.',
                },
            },
        ],
    },
    {
        id: 'sea',
        asked: about,
        why: {
            en: 'Why has he never seen the sea?',
            vi: 'Why has he never seen the sea?',
        },
        options: [
            {
                en: 'He was scared of water.',
                vi: 'Chú sợ nước.',
                note: {
                    en: '“I got scared” comes after he bought the ticket. He says nothing about water.',
                    vi: '“I got scared” là sợ sau khi mua vé. Thư không nhắc gì tới sợ nước.',
                },
            },
            {
                en: "He didn't have a ticket.",
                vi: 'Chú không có vé.',
                note: {
                    en: 'He bought one last week. Look for the sentence with “the train”.',
                    vi: 'Tuần trước chú đã mua vé rồi. Tìm câu có “the train” xem.',
                },
            },
            {
                en: 'The train left too soon.',
                vi: 'Tàu chạy sớm quá.',
                right: true,
                note: {
                    en: '“The train always left before I had time to walk to the beach.”',
                    vi: '“The train always left before I had time”: tàu luôn chạy trước khi chú kịp ra bãi.',
                },
            },
        ],
    },
    {
        id: 'where',
        asked: about,
        why: { en: 'Where is his ticket?', vi: 'Where is his ticket?' },
        options: [
            {
                en: 'Behind the clock',
                vi: 'Sau cái đồng hồ',
                right: true,
                note: {
                    en: '“I hid it behind the clock”: it is the ticket.',
                    vi: '“I hid it behind the clock”: “it” là cái vé. Vé của chú ở ngay sau đồng hồ!',
                },
            },
            {
                en: 'In his pocket',
                vi: 'Trong túi áo',
                note: {
                    en: 'He hid it. Look for “hid”.',
                    vi: 'Chú đã giấu nó đi. Tìm câu có chữ “hid”.',
                },
            },
            {
                en: 'On the beach',
                vi: 'Ở bãi biển',
                note: {
                    en: 'He has never been on the beach. Look for “hid”.',
                    vi: 'Chú chưa từng ra tới bãi biển. Tìm câu có chữ “hid”.',
                },
            },
        ],
    },
];
export const questionsIn: Record<string, string> = {
    old: 'Chú Quang giờ bao nhiêu tuổi?',
    sea: 'Sao chú chưa thấy biển bao giờ?',
    where: 'Vé của chú ở đâu?',
};

/* The minute nobody knows */

/** Minutes after five, for each of the three. */
export const MINUTES = [0, 40, 41] as const;
export const times: Pick = {
    id: 'times',
    asked: { en: 'The hands', vi: 'Gắn hai cái kim' },
    why: {
        en: 'Which time has the Hourglass never seen?',
        vi: 'Ngày cứ chạy từ 5:00 tới 5:40 rồi lặp lại. Chỉnh kim về giờ nào để nó không lặp nữa?',
    },
    options: [
        {
            en: '5:00',
            vi: '5:00',
            replies: [said.seen],
            note: {
                en: 'Every day on this train begins at 5:00. That would be one more round.',
                vi: 'Vòng nào cũng bắt đầu từ 5:00. Chỉnh về đó là lặp thêm một vòng.',
            },
        },
        {
            en: '5:40',
            vi: '5:40',
            replies: [said.seen],
            note: {
                en: 'The train has always stopped at 5:40. He knows that one.',
                vi: 'Lần nào tàu cũng dừng lúc 5:40. Giờ này nó thấy nhiều rồi.',
            },
        },
        {
            en: '5:41',
            vi: '5:41',
            right: true,
            note: {
                en: 'The minute after the end: nobody has ever been there.',
                vi: 'Phút ngay sau lúc lặp lại: chưa ai từng tới đó, kể cả Đồng Hồ Cát.',
            },
        },
    ],
};
const both = {
    en: 'Both are good: “has given” and “needs” tell how it is now.',
    vi: 'Câu nào cũng đúng: chuyện đã đủ rồi, giờ chú cần đi tiếp.',
};
export const speak: Pick = {
    id: 'speak',
    asked: { en: 'To the Hourglass', vi: 'Nói với Đồng Hồ Cát' },
    why: {
        en: 'It gave Mr. Quang more time because he had asked. Tell it why it may stop. Both sentences are right.',
        vi: 'Nó cho chú Quang thêm giờ vì chú đã xin. Nói để nó chịu dừng lại. Chọn câu nào cũng được.',
    },
    options: [
        {
            en: "You've given him enough time.",
            vi: 'Ông đã cho chú ấy đủ thời gian rồi.',
            right: true,
            note: both,
        },
        {
            en: "He doesn't need the same day again. He needs a new one.",
            vi: 'Chú ấy không cần ngày cũ nữa. Chú ấy cần một ngày mới.',
            right: true,
            note: both,
        },
    ],
};

/* After losing */

export type Round = 'one' | 'two' | 'four';
const from = (list: readonly Exercise[], ...ids: string[]) =>
    ids.map((id) => list.find((each) => each.id === id)!);
const DRILLS: Record<Round, readonly Exercise[]> = {
    one: [
        ...from(second.exercises, 'tt2-1', 'tt2-2'),
        ...from(fourth.exercises, 'tt4-1'),
    ],
    two: from(third.exercises, 'tt3-1', 'tt3-2', 'tt3-5'),
    four: [
        ...from(second.exercises, 'tt2-3', 'tt2-7'),
        ...from(fourth.exercises, 'tt4-3'),
    ],
};
export type Drill = {
    /** What to read before. */
    text?: string;
    pick?: Pick;
    ask?: Ask;
};
/** Of the notebook, for the sentences you put together. */
const PAGES: Record<string, number> = { 'tt2-7': 1 };
const same = (text: string): Text => ({ en: text, vi: text });
const drillOf = (each: Exercise, n: number): Drill => {
    const asked = {
        en: `Practice with An · ${n + 1}/3`,
        vi: `Luyện cùng An · ${n + 1}/3`,
    };
    const text = each.read?.from.map(({ en }) => en).join(' ');
    if (each.type === 'choice')
        return {
            text,
            pick: {
                id: each.id,
                asked,
                why: same(each.prompt.en),
                options: each.options.map((en, i) => ({
                    en,
                    vi: '',
                    right: i === each.answer,
                    note: same(
                        i === each.answer && each.prompt.vi !== each.prompt.en
                            ? `${each.why} (${each.prompt.vi})`
                            : each.why,
                    ),
                })),
            },
        };
    if (each.type !== 'tiles') throw Error(`No drill of ${each.type}`);
    const prompt = each.prompt?.en ?? '';
    const pieces = [...each.answer, ...(each.extra ?? [])];
    return {
        text,
        ask: {
            id: each.id,
            item: asked,
            why: same(prompt),
            page: PAGES[each.id] ?? 0,
            meaning: '',
            end: '.',
            // Never in the right order.
            pieces: [...pieces].reverse(),
            answer: each.answer,
            also: each.also,
            replies: [{ who: 'bu', en: '', vi: '' }],
            because: same(each.why),
            slips: [
                { line: { who: 'bu', en: '', vi: '' }, note: same(each.why) },
            ],
        },
    };
};
export const drills = (round: Round) => DRILLS[round].map(drillOf);

/* What to do */

export const quest: Text = {
    en: 'Stop the day from beginning again',
    vi: 'Ngăn một ngày cứ lặp lại mãi',
};
const two = (en: string, vi: string): Text => ({ en, vi });
export const goals = {
    one: (n: number) =>
        two(
            `1. Read the paper, run to the right place · ${n + 1}/4`,
            `1. Đọc giấy rồi chạy tới đúng chỗ · ${n + 1}/4`,
        ),
    storm: two('Keep away from the shadows', 'Tránh bóng đen, cát sắp đổ'),
    page: two('2. Catch the page', '2. Bắt lấy trang giấy'),
    order: two('2. What happened first?', '2. Chuyện nào xảy ra trước?'),
    three: (n: number) =>
        two(
            `3. Run through the right lane · ${n + 1}/6`,
            `3. Chạy qua làn có từ đúng · ${n + 1}/6`,
        ),
    four: two('4. Read the letter', '4. Đọc lá thư trong đồng hồ'),
    clock: two('Set the clock', 'Chỉnh lại đồng hồ'),
    drill: two('Practise with An, then try again', 'Luyện cùng An rồi đấu lại'),
    end: two('5:41', '5:41'),
};
export const words = {
    page: { en: 'Catch it', vi: 'Bắt lấy' },
    take: { en: 'Read', vi: 'Nhặt lên đọc' },
} satisfies Record<string, Text>;
export const thoughts = {
    one: two(
        'A paper falls from the ceiling. I read it and do what it says before the sand is up.',
        'Giấy rơi từ trần xuống. Bu đọc rồi làm đúng như giấy viết, trước khi cát dâng đầy.',
    ),
    sand: two(
        'Sand on my head! The next paper has three seconds less.',
        'Cát đổ trúng đầu! Tờ sau bị mất ba giây.',
    ),
    late: two(
        'The sand was up before I was there. The same paper again.',
        'Cát đầy mất rồi mà Bu chưa kịp làm. Đọc lại đúng tờ đó nhé.',
    ),
    two: two(
        'He did not think I could do that! Now a page from Khoa’s diary flies around. I need it.',
        'Nó không ngờ Bu làm được! Giờ một trang nhật ký của Khoa bay quanh toa. Bắt lấy để đọc.',
    ),
    order: two(
        'The page does not tell it in the order it happened. Put the earliest thing first.',
        'Bài không kể theo thứ tự đã xảy ra. Xếp việc sớm nhất lên trước.',
    ),
    three: two(
        'He runs away with the hands of the clock! The floor runs the wrong way. The right word turns it around.',
        'Nó cầm hai cái kim chạy mất rồi! Sàn lại trôi ngược. Chạy qua làn có từ đúng thì sàn đổi chiều, đẩy Bu tới.',
    ),
    four: two(
        'I have the hands! And there is a letter in his belly. It is from Mr. Quang.',
        'Bu giật được hai cái kim rồi! Trong bụng nó còn có lá thư. Của chú Quang viết.',
    ),
    asks: two(
        'The letter tells why all this began. Three things I want to know for sure.',
        'Lá thư cho biết vì sao có chuyện này. Bu muốn biết chắc ba điều.',
    ),
    clock: two(
        'Now the hands go back where they belong. But which time?',
        'Giờ gắn kim lại vào đồng hồ. Nhưng chỉnh về giờ nào đây?',
    ),
    drill: two(
        'It is only sleepy. Three short ones with An, and then the same round again.',
        'Không sao, làm ba câu ngắn cùng An và Pebble rồi đấu lại đúng hiệp vừa rồi.',
    ),
} satisfies Record<string, Text>;

export const grammar: readonly { title: Text; note: Text }[] = [
    {
        title: two('Which happened first?', 'Chuyện nào có trước?'),
        note: two(
            'had + past participle was before the rest: the train had already left when Khoa arrived.',
            'had + V3 là chuyện có trước: “When Khoa arrived, the train had already left.” (Tàu đi trước, Khoa tới sau.)',
        ),
    },
    {
        title: two('Until now: have', 'Tới bây giờ: have'),
        note: two(
            'for thirty years, yet, just, ever: have + past participle. Yesterday, last week: past simple.',
            '“for thirty years, yet, just, ever” đi với have + V3. “yesterday, last week” đi với quá khứ đơn.',
        ),
    },
    {
        title: two('In the middle of it', 'Đang làm thì...'),
        note: two(
            'was/were + -ing was going on, and the short thing came in the middle: An was feeding Pebble when the lights went out.',
            'was/were + V-ing là việc đang làm dở, việc xen vào dùng quá khứ đơn: “An was feeding Pebble when the lights went out.”',
        ),
    },
];
export const tip: Text = two(
    'The rising sand is your time. Read, then do exactly what is written. Three stamped tickets for every round.',
    'Cát dâng lên chính là thời gian. Đọc rồi làm đúng như chữ viết. Mỗi hiệp có ba vé bấm.',
);
