/** Everything that is said and asked in chapter 2. The sentences of the script, word for word. */
import type { Line, Text } from '../../../data/types';
import type { Pick3, Reaction, Say } from '../kit/task';

const line =
    (who: Line['who']) =>
    (en: string, vi: string): Line => ({ who, en, vi });
const bu = line('bu');
const phuc = line('phuc');
const nga = line('nga');
const na = line('na');
const t = (vi: string, en: string): Text => ({ en, vi });

export const said = {
    na: na(
        "I'm Na. I'm a student. Yesterday I was as tall as you!",
        'Mình là Na. Mình là học sinh. Hôm qua mình còn cao bằng bạn đấy!',
    ),
    man: na(
        'I saw a man with a stick. He pointed the stick at an apple, and then... I was small.',
        'Mình thấy một người đàn ông cầm cây gậy. Ông ấy chỉ cây gậy vào một quả táo, rồi... mình bé tí.',
    ),
    wand: bu(
        'A man and a stick. The stick is the wand!',
        'Một người đàn ông và cây gậy. Cây gậy chính là cây đũa!',
    ),
    bag: na(
        "My bag is in that tower. There's a piece of paper in it. He dropped the paper!",
        'Túi mình ở trong tháp đó. Trong túi có một tờ giấy. Tờ giấy đó ông ấy làm rơi!',
    ),
    tower: nga(
        "I built this tower. I'm a seller, not an engineer.",
        'Cô xếp cái tháp này. Cô là người bán hàng, không phải kỹ sư.',
    ),
    rope: phuc('Here you are. A rope.', 'Của cháu đây. Một sợi dây.'),
    ladder: phuc(
        "I've got the ladder. Don't look down!",
        'Bác giữ thang rồi. Đừng nhìn xuống!',
    ),
    yes: na("Yes! That's the bag!", 'Đúng rồi! Chính cái túi đó!'),
    receipt: bu(
        "It's a receipt: one jacket, one dress. From a clothes shop.",
        'Một tờ biên lai: một áo khoác, một cái váy. Của một tiệm quần áo.',
    ),
    shop: na(
        "There's only one clothes shop here. The shop behind the tower!",
        'Ở đây chỉ có một tiệm quần áo. Cái tiệm sau tháp!',
    ),
    shaking: bu(
        'The wand is shaking. Why is the floor getting closer?',
        'Cây đũa đang rung. Sao sàn nhà lại gần lại thế?',
    ),
    welcome: na(
        "Bu! You're getting smaller! Welcome to my world.",
        'Bu! Bạn đang nhỏ lại! Chào mừng tới thế giới của mình.',
    ),
    again: nga('Again? I like building it!', 'Nữa à? Cô thích xếp mà!'),

    // Not in the script: what Bu has found out, and what that is for
    climb: bu(
        'If I want to climb, I need a rope and a ladder. Mr. Phuc can help.',
        'Muốn leo thì phải có dây và thang. Nhờ bác Phúc thôi.',
    ),
    remembers: nga(
        'I remember every box. Listen to me, and pull slowly!',
        'Cô nhớ từng cái hộp. Nghe cô nói, rồi rút từ từ thôi!',
    ),
    higher: bu(
        'The tower is still standing. Now we can go up!',
        'Tháp vẫn đứng. Giờ leo lên tiếp được rồi!',
    ),
    cat: bu(
        'A cat as big as a motorbike! It is sleeping in front of my rope.',
        'Con mèo to bằng xe máy! Nó ngủ ngay trước sợi dây để leo lên.',
    ),
    fish: nga(
        'Of course they do! Here is a fish. Catch!',
        'Tất nhiên rồi! Cá đây. Bắt lấy!',
    ),
    empty: na(
        'But where are my pencil and my apple? Can you help me write a note?',
        'Nhưng bút chì với quả táo của mình đâu rồi? Giúp mình làm tờ giấy tìm đồ nhé?',
    ),
    note: na(
        'Great! Now somebody can find my things.',
        'Tuyệt! Giờ ai thấy đồ của mình cũng biết chỗ mà trả.',
    ),
} satisfies Record<string, Line>;

const which: Line = phuc('Sorry, which one?', 'Xin lỗi, cái nào cơ?');
const sorry = (who: Line['who'], reason: Text): Reaction => ({
    lines: [{ ...which, who }],
    reason,
});
const TO_PHUC = t('Nói với bác Phúc', 'Tell Mr. Phuc');
const TO_NA = t('Tả cho Na', 'Tell Na');
const TO_NGA = t('Nói với cô Nga', 'Tell Mrs. Nga');

export const tasks = {
    G1: {
        kind: 'say',
        id: 'G1',
        item: TO_PHUC,
        why: t(
            'Bu cần một sợi dây để leo, sợi nào cũng được.',
            'You need a rope to climb. Any rope is fine.',
        ),
        meaning: 'Cháu cần một sợi dây.',
        end: '.',
        pieces: ['rope', 'an', 'need', 'I', 'the', 'a'],
        answer: ['I', 'need', 'a', 'rope'],
        page: 0,
        reason: t(
            'Sợi nào cũng được nên dùng a: a rope.',
            'Any rope is fine, so you say a rope.',
        ),
        slips: [
            {
                when: /^I need the rope\.$/,
                free: true,
                lines: [
                    phuc(
                        'Which rope? I have ten!',
                        'Sợi nào? Bác có mười sợi!',
                    ),
                ],
                reason: t(
                    'The rope là đúng một sợi cả hai người đều biết. Bác có mười sợi nên không biết sợi nào.',
                    'The rope is one you both know. He has ten of them.',
                ),
                shows: 'ropes',
            },
            {
                when: /^I need an rope\.$/,
                ...sorry(
                    'phuc',
                    t(
                        'An chỉ đứng trước nguyên âm. Rope bắt đầu bằng âm r: a rope.',
                        'An goes before a vowel sound. Rope begins with r.',
                    ),
                ),
            },
            {
                when: /^I need rope\.$/,
                ...sorry(
                    'phuc',
                    t(
                        'Thiếu một chữ trước rope. Một sợi, sợi nào cũng được: a rope.',
                        'A word is missing before rope: a rope.',
                    ),
                ),
            },
        ],
        other: sorry(
            'phuc',
            t(
                'Thứ tự của câu: I need, rồi tới a, rồi tên món đồ.',
                'The order is: I need + a + the thing.',
            ),
        ),
    },
    G2: {
        kind: 'say',
        id: 'G2',
        item: TO_PHUC,
        why: t(
            'Ở đây chỉ có một cái thang. Nhờ bác giữ nó cho Bu leo.',
            'There is only one ladder here. Ask him to hold it.',
        ),
        meaning: 'Bác giữ giúp cái thang với.',
        end: '.',
        pieces: ['a', 'please', 'ladder', 'hold', 'the', 'an'],
        answer: ['hold', 'the', 'ladder', 'please'],
        also: [
            ['please', 'hold', 'the', 'ladder'],
            ['hold', 'the', 'ladder'],
        ],
        page: 0,
        reason: t(
            'Ở đây chỉ có một cái thang, ai cũng biết cái nào: the ladder.',
            'There is only one ladder here, so you both know which: the ladder.',
        ),
        slips: [
            {
                when: /hold a ladder/i,
                free: true,
                lines: [
                    phuc(
                        "I'm holding a ladder. Now what?",
                        'Bác đang giữ một cái thang đây. Rồi sao?',
                    ),
                ],
                reason: t(
                    'A ladder là thang nào cũng được, nên bác ôm một cái khác về. Cái thang ở đây là the ladder.',
                    'A ladder is any ladder, so he brought another one. You want the ladder here.',
                ),
                shows: 'otherLadder',
            },
            {
                when: /hold an ladder/i,
                ...sorry(
                    'phuc',
                    t(
                        'An chỉ đứng trước nguyên âm, mà ladder bắt đầu bằng âm l. Với lại đây là đúng cái thang này: the.',
                        'An goes before a vowel sound. And you mean this one: the.',
                    ),
                ),
            },
            {
                when: /hold ladder/i,
                ...sorry(
                    'phuc',
                    t(
                        'Thiếu một chữ trước ladder. Cả hai đều biết cái thang nào: the ladder.',
                        'A word is missing before ladder: the ladder.',
                    ),
                ),
            },
        ],
        other: sorry(
            'phuc',
            t(
                'Nhờ ai làm gì thì bắt đầu bằng động từ: hold, rồi tới the ladder.',
                'Begin with what he should do: hold + the ladder.',
            ),
        ),
    },
    G3: {
        kind: 'say',
        id: 'G3',
        item: TO_NA,
        why: t(
            'Trên kia có một cái ô cũ, giờ mới thấy lần đầu. Na hỏi Bu thấy gì.',
            'You see an old umbrella up there for the first time. Tell Na.',
        ),
        meaning: 'Mình thấy một cái ô cũ.',
        end: '.',
        pieces: ['umbrella', 'a', 'I can see', 'old', 'an'],
        answer: ['I can see', 'an', 'old', 'umbrella'],
        page: 1,
        reason: t(
            'Nhắc lần đầu nên là a hoặc an. Chữ ngay sau là old, bắt đầu bằng nguyên âm: an old umbrella.',
            'It is new to her, and old begins with a vowel sound: an old umbrella.',
        ),
        slips: [
            {
                when: /a old umbrella/i,
                lines: [
                    na(
                        "A... old? I can't hear the words. Say an.",
                        'A... old à? Nghe dính quá. Nói an đi.',
                    ),
                ],
                reason: t(
                    'A đứng trước old nghe dính vào nhau. Trước nguyên âm thì dùng an: an old umbrella.',
                    'Before a vowel sound you say an: an old umbrella.',
                ),
            },
            {
                when: /an umbrella\.$/i,
                free: true,
                lines: [
                    na(
                        'An umbrella? What is it like?',
                        'Một cái ô à? Nó trông thế nào?',
                    ),
                ],
                reason: t(
                    'Câu này đúng, nhưng chưa tả. Nói thêm là nó cũ: old đứng trước umbrella.',
                    'That is right, but say that it is old, too.',
                ),
            },
            {
                when: /umbrella old/i,
                ...sorry(
                    'na',
                    t(
                        'Từ tả đứng trước tên món đồ: old umbrella.',
                        'The word that describes it comes first: old umbrella.',
                    ),
                ),
            },
            {
                when: /I can see (old )?umbrella/i,
                ...sorry(
                    'na',
                    t(
                        'Thiếu một chữ trước old. Nhắc lần đầu, trước nguyên âm: an old umbrella.',
                        'A word is missing before old: an old umbrella.',
                    ),
                ),
            },
        ],
        other: sorry(
            'na',
            t(
                'Thứ tự của câu: I can see, rồi an, rồi từ tả, rồi tên món đồ.',
                'The order is: I can see + an + old + umbrella.',
            ),
        ),
    },
    G4: {
        kind: 'say',
        id: 'G4',
        item: TO_NA,
        why: t(
            'Cạnh cái ô lúc nãy là cái túi của Na. Báo cho bạn ấy biết chỗ.',
            "Na's bag is beside that umbrella. Tell her where it is.",
        ),
        meaning: 'Cái ô ở cạnh cái túi.',
        end: '.',
        pieces: [
            'a bag',
            'is next to',
            'the bag',
            'an umbrella',
            'the umbrella',
        ],
        answer: ['the umbrella', 'is next to', 'the bag'],
        also: [['the bag', 'is next to', 'the umbrella']],
        page: 0,
        reason: t(
            'Cái ô vừa nhắc rồi, còn cái túi là túi của Na. Cả hai đều biết cái nào nên dùng the.',
            'You have spoken about the umbrella, and the bag is hers: the, twice.',
        ),
        slips: [
            {
                when: /\ba bag/i,
                lines: [
                    na(
                        'Any bag? I want mine!',
                        'Túi nào cũng được à? Mình cần túi của mình!',
                    ),
                ],
                reason: t(
                    'A bag là túi nào cũng được. Na đang tìm đúng cái túi của mình: the bag.',
                    'A bag is any bag. Na wants hers: the bag.',
                ),
            },
            {
                when: /\ban umbrella/i,
                lines: [
                    na(
                        'Another umbrella? How many are there?',
                        'Thêm một cái ô nữa à? Có mấy cái?',
                    ),
                ],
                reason: t(
                    'Cái ô vừa nhắc lúc nãy rồi. Nói an umbrella thì Na tưởng là một cái khác.',
                    'You have spoken about it before. An umbrella sounds like another one.',
                ),
            },
        ],
        other: sorry(
            'na',
            t(
                'Nói một món, rồi is next to, rồi món bên cạnh.',
                'Say one thing, then is next to, then the other thing.',
            ),
        ),
    },
    G5: {
        kind: 'say',
        id: 'G5',
        item: TO_NGA,
        why: t(
            'Mèo chặn đường lên. Xin cô Nga cá: loài mèo nào mà chẳng thích cá.',
            'The cat is in the way. Ask for fish: all cats like it.',
        ),
        meaning: 'Mèo thích cá.',
        end: '.',
        pieces: ['love', 'the fish', 'fish', 'cats', 'the cats'],
        answer: ['cats', 'love', 'fish'],
        page: 2,
        reason: t(
            'Nói chung cả loài mèo và cá nói chung thì không cần a hay the.',
            'You mean all cats and any fish, so there is no a and no the.',
        ),
        slips: [
            {
                when: /^The cats love the fish\.$/,
                lines: [
                    nga(
                        'Which cats? Which fish?',
                        'Mấy con mèo nào? Con cá nào?',
                    ),
                ],
                reason: t(
                    'The cats là mấy con mèo nào đó cô phải biết. Nói cả loài thì bỏ the: Cats love fish.',
                    'The cats are some cats she should know. For all cats, leave out the.',
                ),
            },
            {
                when: /^The cats love/,
                ...sorry(
                    'nga',
                    t(
                        'The cats là mấy con mèo nào đó cô phải biết. Nói cả loài thì bỏ the.',
                        'For all cats, leave out the.',
                    ),
                ),
            },
            {
                when: /^Cats love the fish/,
                ...sorry(
                    'nga',
                    t(
                        'The fish là đúng con cá nào đó. Cá nào mèo cũng thích, nên bỏ the.',
                        'The fish is one fish. Cats like any fish, so leave out the.',
                    ),
                ),
            },
            {
                when: /^(The f|F)ish love (the )?cats/,
                ...sorry(
                    'nga',
                    t(
                        'Câu này nói cá thích mèo. Ai thích thì đứng trước love.',
                        'This says that fish love cats. Turn it round.',
                    ),
                ),
            },
        ],
        other: sorry(
            'nga',
            t(
                'Ai thích, rồi love, rồi thích gì.',
                'Say who, then love, then what.',
            ),
        ),
    },
    lost1: gap(
        'lost1',
        'I lost ___ small yellow pencil at the market today.',
        ['a', 'an', 'the'],
        'Hôm nay mình làm mất một cây bút chì nhỏ màu vàng ở chợ.',
        t(
            'Cây bút mới nhắc lần đầu, người đọc chưa biết.',
            'The reader has not heard of the pencil yet.',
        ),
        t(
            'Nhắc lần đầu nên dùng a. Small bắt đầu bằng phụ âm.',
            'It is new, and small begins with a consonant.',
        ),
        {
            an: t(
                'An đứng trước nguyên âm. Chữ ngay sau là small, bắt đầu bằng s.',
                'An goes before a vowel sound. Small begins with s.',
            ),
            the: t(
                'The là cây bút người đọc đã biết, mà đây mới nhắc lần đầu.',
                'The is for what the reader knows. This is the first time.',
            ),
        },
    ),
    lost2: gap(
        'lost2',
        '___ pencil has my name on it.',
        ['A', 'The', 'An'],
        'Trên cây bút có tên mình.',
        t(
            'Vẫn là cây bút ở câu trước.',
            'It is still the pencil of the sentence before.',
        ),
        t(
            'Cây bút vừa nhắc ở câu trước, giờ ai cũng biết cây nào.',
            'You have just spoken about it, so now everybody knows which.',
        ),
        {
            A: t(
                'A pencil nghe như một cây bút khác. Đây là cây vừa nhắc.',
                'A pencil sounds like another one.',
            ),
            An: t(
                'An đứng trước nguyên âm, mà pencil bắt đầu bằng p. Với lại đây là cây vừa nhắc.',
                'Pencil begins with p, and you have just spoken about it.',
            ),
        },
    ),
    lost3: gap(
        'lost3',
        'I also lost ___ apple.',
        ['the', 'a', 'an'],
        'Mình cũng mất một quả táo.',
        t('Quả táo thì mới nhắc lần đầu.', 'The apple is new to the reader.'),
        t(
            'Nhắc lần đầu, và apple bắt đầu bằng nguyên âm.',
            'It is new, and apple begins with a vowel sound.',
        ),
        {
            the: t(
                'The là quả táo người đọc đã biết, mà đây mới nhắc lần đầu.',
                'The is for what the reader knows already.',
            ),
            a: t(
                'A đứng trước phụ âm. Apple bắt đầu bằng nguyên âm a.',
                'Apple begins with a vowel sound, so a does not fit.',
            ),
        },
    ),
    lost4: gap(
        'lost4',
        'If you find them, please come to ___ bakery next to the gate.',
        ['an', 'the', 'a'],
        'Ai thấy thì tới tiệm bánh cạnh cổng giúp mình.',
        t(
            'Ở chợ chỉ có một tiệm bánh cạnh cổng.',
            'There is only one bakery next to the gate.',
        ),
        t(
            'Chỉ có một tiệm bánh cạnh cổng, nên là the.',
            'There is only one, so you say the.',
        ),
        {
            an: t(
                'An đứng trước nguyên âm, mà bakery bắt đầu bằng b. Với lại chỉ có một tiệm.',
                'Bakery begins with b, and there is only one.',
            ),
            a: t(
                'A bakery là tiệm bánh nào cũng được. Chỉ đúng tiệm cạnh cổng mới nhận đồ.',
                'A bakery is any bakery. You mean the one next to the gate.',
            ),
        },
    ),
} as const satisfies Record<string, Say | Pick3>;

function gap(
    id: string,
    frame: string,
    texts: readonly string[],
    meaning: string,
    why: Text,
    reason: Text,
    wrong: Record<string, Text>,
): Pick3 {
    return {
        kind: 'pick',
        id,
        frame,
        item: t('Giấy tìm đồ', 'Lost note'),
        why,
        meaning,
        page: id === 'lost3' ? 1 : 0,
        reason,
        options: texts.map((text) =>
            wrong[text] ? { text, reason: wrong[text] } : { text, right: true },
        ),
    };
}

export const ALL = Object.values(tasks);
export const NOTE: readonly Pick3[] = [
    tasks.lost1,
    tasks.lost2,
    tasks.lost3,
    tasks.lost4,
];

/** What is pulled out of the tower. Mrs. Nga only says it in English. */
export type Round = {
    id: string;
    call: Line;
    right: readonly string[];
    /** What you have then, as the strip shows it. */
    took: string;
    reason: Text;
    wrong: Readonly<Record<string, { said: string; reason: Text }>>;
};
const notNow = (said: string, vi: string, en: string) => ({
    said,
    reason: t(vi, en),
});
export const rounds = {
    green: {
        id: 'green',
        call: nga(
            'Take a green box. Any green box is fine.',
            'Lấy một hộp xanh lá. Hộp xanh lá nào cũng được.',
        ),
        right: ['green1', 'green2', 'green3'],
        took: 'a green box',
        reason: t(
            'Cô nói a green box: hộp xanh lá nào cũng đúng.',
            'She said a green box, so any of the three is right.',
        ),
        wrong: {
            red: notNow(
                'a red box',
                'Hộp này màu đỏ. Cô xin a green box: hộp xanh lá nào cũng được.',
                'This one is red. She wants a green box.',
            ),
            hatLeft: notNow(
                'a hat',
                'Đây là cái mũ. Cô xin a green box: một hộp xanh lá.',
                'This is a hat. She wants a green box.',
            ),
            drumLeft: notNow(
                'a drum',
                'Đây là cái trống. Cô xin a green box: một hộp xanh lá.',
                'This is a drum. She wants a green box.',
            ),
            drumRight: notNow(
                'a drum',
                'Đây là cái trống. Cô xin a green box: một hộp xanh lá.',
                'This is a drum. She wants a green box.',
            ),
        },
    },
    drum: {
        id: 'drum',
        call: nga(
            "There's a hat and a drum on the left. Take the drum.",
            'Bên trái có cái mũ và cái trống. Lấy cái trống.',
        ),
        right: ['drumLeft'],
        took: 'the drum on the left',
        reason: t(
            'The drum là đúng cái trống vừa nhắc: cái ở bên trái, cạnh cái mũ.',
            'The drum is the one she has just spoken about, on the left.',
        ),
        wrong: {
            drumRight: notNow(
                'the other drum',
                'Trống này ở bên phải. The drum là cái vừa nhắc: on the left, bên trái.',
                'This one is on the right. The drum is the one on the left.',
            ),
            hatLeft: notNow(
                'the hat',
                'Cô có nhắc cái mũ, nhưng cô bảo lấy cái trống: Take the drum.',
                'She spoke about the hat, but you should take the drum.',
            ),
        },
    },
    book: {
        id: 'book',
        call: nga(
            'Now take a book, but not the one under the cat!',
            'Giờ lấy một quyển sách, nhưng đừng lấy quyển dưới con mèo!',
        ),
        right: ['book1', 'book2'],
        took: 'a book',
        reason: t(
            'A book: quyển nào cũng được, trừ the one under the cat.',
            'A book is any book, only not the one under the cat.',
        ),
        wrong: {
            bookCat: notNow(
                'the book under the cat',
                'Not the one under the cat: đừng lấy quyển dưới con mèo. Hai quyển kia quyển nào cũng được.',
                'She said: not the one under the cat.',
            ),
        },
    },
    orange: {
        id: 'orange',
        call: nga(
            'Can you see an orange box and an orange? Take the orange.',
            'Cháu thấy cái hộp màu cam và quả cam không? Lấy quả cam.',
        ),
        right: ['orange'],
        took: 'the orange',
        reason: t(
            'The orange là quả cam. Cái hộp thì phải nói the orange box.',
            'The orange is the fruit. The other is the orange box.',
        ),
        wrong: {
            orangeBox: notNow(
                'the orange box',
                'Đây là the orange box, cái hộp màu cam. Cô chỉ nói the orange: quả cam.',
                'This is the orange box. She wants the orange, the fruit.',
            ),
        },
    },
    bag: {
        id: 'bag',
        call: nga(
            'The umbrella is holding everything up. Take the bag first.',
            'Cái ô đang đỡ cả tháp. Lấy cái túi trước.',
        ),
        right: ['bag'],
        took: 'the bag',
        reason: t(
            'Take the bag first: lấy cái túi trước. Cái ô đang đỡ cả tháp.',
            'The bag first. The umbrella is holding everything up.',
        ),
        wrong: {
            umbrella: notNow(
                'the umbrella',
                'The umbrella is holding everything up: cái ô đang đỡ cả tháp, rút là đổ.',
                'The umbrella is holding everything up.',
            ),
        },
    },
} as const satisfies Record<string, Round>;
export type RoundId = keyof typeof rounds;
/** When you pull something that belongs to another round. */
export const elsewhere = (call: Line) => ({
    said: '?',
    reason: t(
        'Món này cô không nhắc tới. Nghe lại: ' + call.en,
        'She has not spoken about this one. ' + call.en,
    ),
});

export const hints = {
    phuc: bu('Mr. Phuc is at the tower.', 'Bác Phúc đứng ngay chân tháp.'),
    pull: bu(
        'Slowly. Hold, let go, hold again.',
        'Từ từ thôi. Giữ E, thả ra, rồi giữ tiếp.',
    ),
};

export const grammar: readonly { title: Text; note: Text }[] = [
    {
        title: t('a hay the', 'A or the'),
        note: {
            en: 'Take a green box. Take the green box.',
            vi: 'a: cái nào cũng được, hoặc nhắc lần đầu. the: đúng cái đó, cả hai người đều biết cái nào.',
        },
    },
    {
        title: t('a hay an', 'A or an'),
        note: {
            en: 'a box · an orange · an old umbrella',
            vi: 'an đứng trước nguyên âm khi đọc. Nhìn chữ ngay sau nó: an old umbrella, nhưng a yellow umbrella.',
        },
    },
    {
        title: t('Nói chung cả loài', 'All of them'),
        note: {
            en: 'Cats love fish.',
            vi: 'Nói chung cả loài, cả loại thì không cần a hay the.',
        },
    },
];
export const tip = t(
    'a green box: hộp xanh nào cũng được. the green box: đúng cái vừa nhắc. Rút thì giữ E từng nhịp cho tháp khỏi lắc.',
    'A green box is any green box. The green box is the one you both know. Pull in pulses.',
);
export const outcome = {
    title: t('Lấy được túi của Na rồi!', "You have got Na's bag!"),
    known: [
        t(
            'Một người đàn ông dùng cây đũa chỉ vào quả táo, và Na bị thu nhỏ.',
            'A man pointed the wand at an apple, and Na became small.',
        ),
        t(
            'Ông ấy làm rơi tờ biên lai: một áo khoác, một cái váy, của tiệm quần áo sau tháp.',
            'He dropped a receipt for a jacket and a dress, from the clothes shop behind the tower.',
        ),
    ],
    open: t(
        'Giờ Bu cũng bé bằng Na. Và cái bóng trên đầu là của ai?',
        'Now Bu is as small as Na. And whose shadow is that?',
    ),
    next: t(
        'Làm bài học 2, rồi sang màn 3 tìm đường tới tiệm may.',
        'Do lesson 2. In chapter 3 you look for the way to the tailor.',
    ),
};
