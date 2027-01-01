/** Everything that is said and asked in the boss. The sentences of the script, word for word. */
import type { Line, Text } from '../../../data/types';
import type { Pick3, Reaction, Say, Task } from '../kit/task';

const line =
    (who: Line['who']) =>
    (en: string, vi: string): Line => ({ who, en, vi });
const bu = line('bu');
const na = line('na');
const nga = line('nga');
const long = line('long');
const page = line('page');
const t = (vi: string, en: string): Text => ({ en, vi });

export const said = {
    empty: page('You see? Empty again.', 'Thấy chưa? Lại trống trơn.'),
    tickle: page('Words! Real words! They tickle.', 'Chữ! Chữ thật! Nhột quá.'),
    takes: page(
        "I'll take this letter to the factory myself.",
        'Tôi sẽ tự mang lá thư này tới xưởng.',
    ),
    back: na("It's back already. That was quick!", 'Nó về rồi kìa. Nhanh thế!'),
    answer: bu(
        'Dear Bu, Thank you for your clear letter. Please tie the two halves together with this string.',
        'Bu thân mến, cảm ơn lá thư rõ ràng của bạn. Hãy buộc hai nửa lại bằng sợi dây này.',
    ),
    perfect: long(
        'Bigger, smaller... Perfect! Just the right size.',
        'To hơn, nhỏ hơn... Hoàn hảo! Vừa đúng cỡ.',
    ),
    friends: nga(
        "Next time, tell us. We're your friends.",
        'Lần sau nói với bọn tôi nhé. Mình là bạn mà.',
    ),
    ticket: bu(
        "There's something else in the envelope. Another piece of the ticket!",
        'Trong phong bì còn thứ khác. Lại một mảnh vé!',
    ),
    behind: na("There's a loudspeaker on the back.", 'Mặt sau có cái loa.'),
    rule: line('yen')(
        "Attention, please! Today's rule: everybody must walk backwards!",
        'Xin chú ý! Luật hôm nay: mọi người phải đi lùi!',
    ),
    who: bu('Who makes a rule like that?', 'Ai lại ra cái luật như thế?'),
    // Not in the script: why you do each round, and what to do in it.
    covers: na(
        "Look! It can't attack where there are words!",
        'Nhìn kìa! Chỗ nào có chữ rồi thì nó không tấn công được!',
    ),
    erasers: nga(
        'Take these three erasers. They stop paper planes!',
        'Cầm ba cục tẩy này. Nó đỡ được máy bay giấy!',
    ),
    wrong: page(
        'But what went wrong? Nobody ever tells me.',
        'Nhưng chuyện gì đã xảy ra? Chẳng ai kể tôi nghe.',
    ),
    ask: page(
        'So what do you want? Catch me, and ask nicely!',
        'Vậy bạn muốn gì? Bắt được tôi đã, rồi nhờ cho lịch sự!',
    ),
    whole: bu(
        "Please stay. I'm going to write the whole letter now.",
        'Bạn ở lại nhé. Giờ mình sẽ viết cả lá thư.',
    ),
    late: page('Too slow. Still empty.', 'Chậm quá. Vẫn trống trơn.'),
    practise: na(
        "Come out of there, Bu! Let's practise three sentences.",
        'Chui ra đây, Bu! Mình luyện ba câu đã.',
    ),
    again: na('Now you know it. Try again!', 'Giờ thì biết rồi. Lại nào!'),
    tie: bu(
        'I can tie the two halves together now.',
        'Giờ mình buộc hai nửa lại được rồi.',
    ),
    apple: bu(
        'The wand is whole again. Let me try it on that apple!',
        'Đũa lành rồi. Để mình thử với quả táo kia!',
    ),
} satisfies Record<string, Line>;

/* Round 1: three sheets, and only one of them belongs in a letter */

export type Sheet = { text: string; reason: Text; lines?: readonly Line[] };
export type Turn = {
    id: string;
    /** What the letter needs now. */
    needs: Text;
    right: Sheet & { vi: string };
    wrong: readonly [Sheet, Sheet];
};
export const turns: readonly Turn[] = [
    {
        id: 'B1',
        needs: t(
            'Lời chào gửi xưởng. Bu chưa biết tên người nhận.',
            'A greeting for the factory. Bu knows no names there.',
        ),
        right: {
            text: 'Dear Sir or Madam,',
            vi: 'Kính gửi ông hoặc bà,',
            reason: t(
                'Chưa biết tên người nhận thì mở thư bằng Dear Sir or Madam.',
                "It is how a letter begins when you don't know the name.",
            ),
        },
        wrong: [
            {
                text: 'Hey guys!',
                reason: t(
                    'Hey guys là chào bạn bè, không hợp với thư gửi xưởng.',
                    'That is for friends, not for a factory.',
                ),
            },
            {
                text: 'Dear Mum,',
                reason: t(
                    'Dear Mum là thư cho mẹ. Người ở xưởng đâu phải mẹ của Bu.',
                    "That is for Bu's mother, not for a factory.",
                ),
            },
        ],
    },
    {
        id: 'B2',
        needs: t('Vì sao Bu viết thư này?', 'Why does Bu write this letter?'),
        right: {
            text: 'I am writing to complain about a wand.',
            vi: 'Tôi viết thư để phàn nàn về một cây đũa.',
            reason: t(
                'I am writing to… nói ngay vì sao viết. Complain about là phàn nàn về món gì.',
                'I am writing to… says at once why you write.',
            ),
        },
        wrong: [
            {
                text: 'I want to tell you something funny.',
                reason: t(
                    'Câu này là kể chuyện vui. Xưởng sẽ không biết Bu cần phàn nàn.',
                    'Then the factory does not know that something is wrong.',
                ),
            },
            {
                text: 'Your wand is stupid!',
                reason: t(
                    'Chê là stupid thì bất lịch sự, mà người ta vẫn chưa biết chuyện gì sai.',
                    'That is rude, and it does not say what is wrong.',
                ),
                lines: [
                    page(
                        "That's rude. Nobody answers a rude letter.",
                        'Bất lịch sự. Chẳng ai trả lời một lá thư bất lịch sự.',
                    ),
                ],
            },
        ],
    },
    {
        id: 'B3',
        needs: t(
            'Chợ mua đũa của xưởng hồi nào?',
            'When did the market buy the wand?',
        ),
        right: {
            text: 'We bought it from your factory last month.',
            vi: 'Chúng tôi mua nó của xưởng tháng trước.',
            reason: t(
                'Last month là tháng trước, chuyện đã xong, nên buy đổi thành bought.',
                'Last month is over, so it is the past: bought.',
            ),
        },
        wrong: [
            {
                text: 'We buy it from your factory last month.',
                reason: t(
                    'Last month đã qua rồi, nên không dùng buy. Cần quá khứ: bought.',
                    'Last month is over, so buy has to change: bought.',
                ),
            },
            {
                text: 'We have bought it from your factory last month.',
                reason: t(
                    'Đã nói rõ last month thì không dùng have bought. Chỉ cần bought.',
                    'With last month you say when, so no have: just bought.',
                ),
            },
        ],
    },
];

/* Round 2: the word that is missing */

export type Gap = {
    id: string;
    /** With ___ where the word goes. */
    text: string;
    vi: string;
    right: string;
    reason: Text;
    wrong: readonly (readonly [word: string, reason: Text])[];
};
export const gaps: readonly Gap[] = [
    {
        id: 'B4',
        text: 'The wand made an apple ___ than a train.',
        vi: 'Cây đũa làm một quả táo to hơn cả đoàn tàu.',
        right: 'bigger',
        reason: t(
            'Big ngắn nên thêm -er, rồi tới than: bigger than.',
            'Big is short: bigger than.',
        ),
        wrong: [
            [
                'more big',
                t(
                    'Big ngắn nên không dùng more. Thêm -er: bigger.',
                    'Big is short, so no more: bigger.',
                ),
            ],
            [
                'biggest',
                t(
                    'Biggest là to nhất. Có than là so hai món: bigger.',
                    'Than compares two things: bigger.',
                ),
            ],
        ],
    },
    {
        id: 'B5',
        text: 'There was too ___ flour in the bakery.',
        vi: 'Tiệm bánh có quá nhiều bột.',
        right: 'much',
        reason: t(
            'Bột không đếm được, lại đi với there was, nên là too much.',
            "You can't count flour: too much.",
        ),
        wrong: [
            [
                'many',
                t(
                    'Many dành cho món đếm được. Bột không đếm được: much.',
                    "Many is for things you can count. You can't count flour.",
                ),
            ],
            [
                'few',
                t(
                    'Few là ít, và chỉ dành cho món đếm được. Ở đây bột quá nhiều.',
                    'Few means not many, and there was a lot of flour.',
                ),
            ],
        ],
    },
    {
        id: 'B6',
        text: "The roof wasn't high ___.",
        vi: 'Mái nhà không đủ cao.',
        right: 'enough',
        reason: t(
            'Enough đứng sau tính từ: high enough là đủ cao.',
            'Enough comes after the adjective: high enough.',
        ),
        wrong: [
            [
                'too',
                t(
                    'Too đứng trước tính từ, không đứng cuối câu như vậy.',
                    'Too comes before the adjective, not after it.',
                ),
            ],
            [
                'much',
                t(
                    'Much không đi sau high. Không đủ cao là not high enough.',
                    'Much does not go after high. It is not high enough.',
                ),
            ],
        ],
    },
    {
        id: 'B7',
        text: 'A girl became as small ___ a button.',
        vi: 'Một cô bé nhỏ lại bằng cái cúc áo.',
        right: 'as',
        reason: t(
            'As … as đi thành cặp: as small as là nhỏ bằng.',
            'As … as is a pair: as small as.',
        ),
        wrong: [
            [
                'than',
                t(
                    'Than đi với smaller. Đã có as small thì cần as nữa.',
                    'Than goes with smaller. After as small comes as.',
                ),
            ],
            [
                'so',
                t(
                    'Không nói as small so. Cặp đúng là as … as.',
                    'The pair is as … as.',
                ),
            ],
        ],
    },
];

/* Round 3: words that fall out of a bird, in the right order */

export const WORDS = [
    'repair',
    'could',
    'please',
    'the wand',
    'you',
    'can',
    'to',
] as const;
export type Word = (typeof WORDS)[number];
export const REQUEST_VI = 'Xin quý xưởng sửa giúp cây đũa.';
/** All the orders that are right, and how they are written. */
export const requests: readonly (readonly [readonly Word[], string])[] = [
    [
        ['could', 'you', 'please', 'repair', 'the wand'],
        'Could you please repair the wand?',
    ],
    [
        ['could', 'you', 'repair', 'the wand', 'please'],
        'Could you repair the wand, please?',
    ],
    [
        ['please', 'could', 'you', 'repair', 'the wand'],
        'Please could you repair the wand?',
    ],
];
/** Whether the word may come next. */
export const fits = (so: readonly Word[], word: Word) =>
    requests.some(
        ([order]) =>
            order[so.length] === word &&
            so.every((each, i) => order[i] === each),
    );
export const wordReason: Record<Word, Text> = {
    could: t(
        'Could mở đầu một câu nhờ lịch sự.',
        'Could begins a polite question.',
    ),
    you: t('Could you…: nhờ ai đó làm giúp.', 'Could you… asks somebody.'),
    please: t('Please làm câu nhờ mềm hơn.', 'Please makes it kinder.'),
    repair: t(
        'Sau could you là động từ, không có to.',
        'After could you comes the verb, without to.',
    ),
    'the wand': t('Sửa cái gì? Sửa cây đũa.', 'Repair what? The wand.'),
    can: t('', ''),
    to: t('', ''),
};
/** Why this word slips out of your paws now. */
export function slipReason(so: readonly Word[], word: Word): Text {
    if (word === 'can')
        return t(
            'Can you cũng hiểu được, nhưng thư gửi xưởng thì could lịch sự hơn.',
            'For a letter to a factory, could is more polite than can.',
        );
    if (word === 'to')
        return t(
            'Câu này không cần to: could you repair, không phải could you to repair.',
            'No to here: could you repair.',
        );
    const last = so.at(-1);
    if (!last)
        return t(
            'Câu nhờ không bắt đầu bằng chữ này. Tìm could trước.',
            'A polite question begins with could.',
        );
    if (last === 'could' || (last === 'please' && so.length === 1))
        return t(
            last === 'could'
                ? 'Sau could là người mình nhờ: you.'
                : 'Sau please ở đầu câu là could.',
            last === 'could'
                ? 'After could comes the person: you.'
                : 'After please at the beginning comes could.',
        );
    if (last === 'you' || last === 'please')
        return t(
            'Giờ cần động từ: nhờ xưởng làm gì? Repair là sửa.',
            'Now the verb: what should they do? Repair it.',
        );
    return t(
        'Repair rồi thì phải nói sửa cái gì: the wand.',
        'After repair, say what: the wand.',
    );
}

/* Round 4: the whole letter, and two right answers in most places */

const LETTER = t('Dựng lá thư', 'Write the letter');
type Slot = Pick3 & { id: 'L1' | 'L2' | 'L3' | 'L4' };
export const slots: readonly Slot[] = [
    {
        kind: 'pick',
        id: 'L1',
        item: LETTER,
        why: t(
            'Chuyện gì đã sai? Có hai câu đúng: chọn câu Bu thích.',
            'What went wrong? Two are right: take the one you like.',
        ),
        meaning: 'Hôm qua nó làm một quả táo to hơn cả đoàn tàu.',
        page: 2,
        reason: t(
            'So sánh đúng rồi: bigger than là to hơn, as small as là nhỏ bằng.',
            'A right comparison: bigger than, or as small as.',
        ),
        options: [
            {
                text: 'Yesterday it made an apple bigger than a train.',
                right: true,
                meaning: 'Hôm qua nó làm một quả táo to hơn cả đoàn tàu.',
            },
            {
                text: 'It made an apple more big than a train.',
                reason: t(
                    'Big ngắn nên thêm -er: bigger than, không phải more big.',
                    'Big is short: bigger than.',
                ),
            },
            {
                text: 'It made a girl as small as a button.',
                right: true,
                meaning: 'Nó làm một cô bé nhỏ bằng cái cúc áo.',
            },
        ],
    },
    {
        kind: 'pick',
        id: 'L2',
        item: LETTER,
        why: t(
            'Rồi sao nữa? Kể hậu quả ở chợ. Lại có hai câu đúng.',
            'And then? Tell what it did to the market. Two are right.',
        ),
        meaning: 'Tiệm bánh có quá nhiều bột.',
        page: 2,
        reason: t(
            'Too much đi với món không đếm được, còn enough đứng sau tính từ.',
            'Too much for what you cannot count, and enough after the adjective.',
        ),
        options: [
            {
                text: 'There was too many flour in the bakery.',
                reason: t(
                    'Bột không đếm được: too much flour, không phải too many.',
                    "You can't count flour: too much.",
                ),
            },
            {
                text: 'There was too much flour in the bakery.',
                right: true,
                meaning: 'Tiệm bánh có quá nhiều bột.',
            },
            {
                text: 'The market is not safe enough for our customers.',
                right: true,
                meaning: 'Khu chợ không đủ an toàn cho khách.',
            },
        ],
    },
    {
        kind: 'pick',
        id: 'L3',
        item: LETTER,
        why: t(
            'Bu muốn xưởng làm gì? Nhờ cho lịch sự. Có hai câu đúng.',
            'What should the factory do? Ask politely. Two are right.',
        ),
        meaning: 'Xin quý xưởng sửa giúp cây đũa.',
        page: 1,
        reason: t(
            'Could you please… là nhờ lịch sự, nên người ta vui lòng giúp.',
            'Could you please… is polite, so they will be glad to help.',
        ),
        options: [
            {
                text: 'Could you please repair the wand?',
                right: true,
                meaning: 'Xin quý xưởng sửa giúp cây đũa.',
            },
            {
                text: 'Could you please send us a new one?',
                right: true,
                meaning: 'Xin quý xưởng gửi cho chúng tôi cây mới.',
            },
            {
                text: 'Send me a new wand now!',
                reason: t(
                    'Ra lệnh như vậy là bất lịch sự. Nhờ thì dùng Could you please…',
                    'That is an order. To ask, say Could you please…',
                ),
            },
        ],
    },
    {
        kind: 'pick',
        id: 'L4',
        item: LETTER,
        why: t(
            'Còn lời chào cuối. Thư mở bằng Dear Sir or Madam.',
            'And the end. The letter begins with Dear Sir or Madam.',
        ),
        meaning: 'Trân trọng,',
        page: 0,
        reason: t(
            'Mở bằng Dear Sir or Madam thì kết bằng Yours faithfully.',
            'Dear Sir or Madam goes with Yours faithfully.',
        ),
        options: [
            {
                text: 'Lots of love,',
                reason: t(
                    'Lots of love là gửi người thân. Đây là thư cho người chưa quen.',
                    'That is for your family, not for a factory.',
                ),
            },
            {
                text: 'See you soon,',
                reason: t(
                    'See you soon là hẹn gặp bạn bè. Thư này cần lời kết trang trọng.',
                    'That is for friends you will meet.',
                ),
            },
            { text: 'Yours faithfully,', right: true, meaning: 'Trân trọng,' },
        ],
    },
];
/** What the first round has written already. */
export const opening: readonly Line[] = turns.map(({ right }) =>
    bu(right.text, right.vi),
);
export const SIGNED = bu('Bu', 'Bu');
/** The letter as you have built it. */
export const letterOf = (said: Record<string, string>): Line[] => [
    ...opening,
    ...slots.flatMap(({ id, options }) => {
        const mine = options.find(({ text }) => text === said[id]);
        return mine ? [bu(mine.text, mine.meaning!)] : [];
    }),
];

/* Three sentences to practise when the erasers are gone */

const PRACTICE = t('Luyện với Na', 'Practice with Na');
const what = (reason: Text): Reaction => ({ lines: [], reason });
export const practice = {
    P5: {
        kind: 'say',
        id: 'P5',
        item: PRACTICE,
        why: t(
            'Nhờ lịch sự: gửi cho tôi cái mới.',
            'Ask for a new one, politely.',
        ),
        meaning: 'Xin gửi cho tôi cái mới được không?',
        pieces: ['send me', 'please', 'a new one', 'you', 'could'],
        answer: ['could', 'you', 'please', 'send me', 'a new one'],
        also: [
            ['could', 'you', 'send me', 'a new one', 'please'],
            ['please', 'could', 'you', 'send me', 'a new one'],
        ],
        page: 1,
        reason: t(
            'Could you mở đầu câu nhờ, rồi mới tới send.',
            'Could you comes first, then the verb.',
        ),
        slips: [],
        other: what(
            t(
                'Could you đứng trước động từ: could you, rồi send me.',
                'Could you comes before the verb.',
            ),
        ),
    },
    P6: {
        kind: 'pick',
        id: 'P6',
        item: PRACTICE,
        why: t(
            'Thư mở bằng Dear Sir or Madam thì kết bằng câu nào?',
            'The letter begins with Dear Sir or Madam. How does it end?',
        ),
        meaning: 'Trân trọng,',
        page: 0,
        reason: t(
            'Thư trang trọng, chưa biết tên người nhận: Yours faithfully.',
            'A formal letter to somebody without a name.',
        ),
        options: [
            { text: 'Yours faithfully,', right: true },
            {
                text: 'See you soon,',
                reason: t(
                    'See you soon là hẹn gặp bạn bè, không hợp thư trang trọng.',
                    'That is for friends.',
                ),
            },
            {
                text: 'Lots of love,',
                reason: t(
                    'Lots of love là gửi người thân, không hợp thư trang trọng.',
                    'That is for your family.',
                ),
            },
        ],
    },
    P7: {
        kind: 'say',
        id: 'P7',
        item: PRACTICE,
        why: t(
            'Cái mũ mua trên mạng quá nhỏ. Xếp thư: chào, vì sao viết, sai gì, muốn gì, chào cuối.',
            'The hat is too small. Put the letter in order.',
        ),
        meaning:
            'Kính gửi ông hoặc bà, tuần trước tôi mua một cái mũ của tiệm. Nhưng nó quá nhỏ. Xin gửi cho tôi cái to hơn được không? Trân trọng,',
        whole: true,
        end: '.',
        pieces: [
            'But it is too small.',
            'Yours faithfully,',
            'Could you please send me a bigger one?',
            'Dear Sir or Madam,',
            'I bought a hat from your shop last week.',
        ],
        answer: [
            'Dear Sir or Madam,',
            'I bought a hat from your shop last week.',
            'But it is too small.',
            'Could you please send me a bigger one?',
            'Yours faithfully,',
        ],
        page: 0,
        reason: t(
            'Chào, kể chuyện đã xảy ra, rồi mới nhờ, và chào cuối.',
            'Greet, tell what happened, ask, and say goodbye.',
        ),
        slips: [],
        other: what(
            t(
                'Chào trước nhất. Nói chuyện đã xảy ra trước, rồi mới nhờ.',
                'Greet first. Tell what happened before you ask.',
            ),
        ),
    },
    P16: {
        kind: 'say',
        id: 'P16',
        item: PRACTICE,
        why: t(
            'Trong súp nhiều muối quá.',
            'The soup has more salt than it should.',
        ),
        meaning: 'Trong súp nhiều muối quá.',
        end: '.',
        pieces: ['too many', 'salt', 'there is', 'in the soup', 'too much'],
        answer: ['there is', 'too much', 'salt', 'in the soup'],
        also: [['in the soup', 'there is', 'too much', 'salt']],
        page: 2,
        reason: t(
            'Muối không đếm được: there is too much salt.',
            "You can't count salt: too much.",
        ),
        slips: [],
        other: what(
            t(
                'Muối không đếm được nên dùng too much, và câu mở bằng there is.',
                "You can't count salt: there is too much.",
            ),
        ),
    },
    P33: {
        kind: 'pick',
        id: 'P33',
        item: PRACTICE,
        why: t(
            'Giờ Na nhỏ bằng một cái cúc áo.',
            'Na has the same size as a button.',
        ),
        meaning: 'Giờ Na nhỏ bằng một cái cúc áo.',
        frame: 'Now Na is as small ___ a button.',
        page: 2,
        reason: t('As … as đi thành cặp: as small as.', 'As … as is a pair.'),
        options: [
            {
                text: 'than',
                reason: t(
                    'Than đi với smaller, còn as small thì cần as nữa.',
                    'Than goes with smaller.',
                ),
            },
            { text: 'as', right: true },
            {
                text: 'like',
                reason: t(
                    'Không nói as small like. Cặp đúng là as … as.',
                    'The pair is as … as, without like.',
                ),
            },
        ],
    },
    P35: {
        kind: 'say',
        id: 'P35',
        item: PRACTICE,
        why: t('Con gà mái to hơn con mèo.', 'Compare the hen and the cat.'),
        meaning: 'Con gà mái to hơn con mèo.',
        end: '.',
        pieces: ['than', 'the hen', 'more big', 'is', 'the cat', 'bigger'],
        answer: ['the hen', 'is', 'bigger', 'than', 'the cat'],
        page: 2,
        reason: t(
            'Nói con gà trước, và big thành bigger.',
            'The hen first, and big becomes bigger.',
        ),
        slips: [],
        other: what(
            t(
                'Con gà đứng trước, rồi is bigger than. Big ngắn nên không dùng more.',
                'The hen first, then is bigger than, without more.',
            ),
        ),
    },
    P42: {
        kind: 'pick',
        id: 'P42',
        item: PRACTICE,
        why: t(
            'Cái túi không đủ to để đựng sách.',
            'The books do not go into this bag.',
        ),
        meaning: 'Cái túi này không đủ to để đựng sách của mình.',
        frame: "This bag isn't ___ for my books.",
        page: 2,
        reason: t(
            'Enough đứng sau tính từ: big enough.',
            'Enough comes after the adjective.',
        ),
        options: [
            {
                text: 'enough big',
                reason: t(
                    'Enough phải đứng sau tính từ, không đứng trước big.',
                    'Enough goes after big, not before it.',
                ),
            },
            { text: 'big enough', right: true },
            {
                text: 'too enough',
                reason: t(
                    'Too và enough không đi với nhau. Cần tính từ big.',
                    'Too and enough do not go together.',
                ),
            },
        ],
    },
} satisfies Record<string, Say | Pick3>;
/** What round 2 practises, by the sentence you had trouble with. */
const HELPS = [
    ['B7', practice.P33],
    ['B5', practice.P16],
    ['B4', practice.P35],
    ['B6', practice.P42],
] as const;
export const practiceOf = (
    round: 1 | 2,
    missed: Record<string, number>,
): readonly Task[] =>
    round === 1
        ? [practice.P5, practice.P6, practice.P7]
        : HELPS.toSorted(
              ([a], [b]) => Number(!!missed[b]) - Number(!!missed[a]),
          )
              .slice(0, 3)
              .map(([, task]) => task);

/** What the notebook and the card at the end name by its id. */
const shown = (id: string, text: string, meaning: string, reason: Text) =>
    ({
        kind: 'pick',
        id,
        item: LETTER,
        why: reason,
        meaning,
        page: 0,
        reason,
        options: [{ text, right: true }],
    }) satisfies Pick3;
export const ALL: readonly Task[] = [
    ...turns.map(({ id, right }) =>
        shown(id, right.text, right.vi, right.reason),
    ),
    ...gaps.map(({ id, text, right, vi, reason }) =>
        shown(id, text.replace('___', right), vi, reason),
    ),
    shown(
        'B8',
        requests[0][1],
        REQUEST_VI,
        t(
            'Could you please + động từ là cách nhờ lịch sự.',
            'Could you please + verb is a polite question.',
        ),
    ),
    ...slots,
];

export const hints = {
    sheets: bu(
        'I have to jump onto the right sheet. Space!',
        'Mình phải nhảy lên tờ đúng. Bấm phím cách!',
    ),
    gaps: bu(
        'I need the missing word. It is on the ground.',
        'Mình cần chữ còn thiếu. Nó nằm dưới đất.',
    ),
    chase: bu(
        'Shift! And I jump over the boxes.',
        'Giữ Shift! Gặp thùng thì mình nhảy qua.',
    ),
} satisfies Record<string, Line>;

export const grammar: readonly { title: Text; note: Text }[] = [
    {
        title: t('Lá thư phàn nàn', 'A letter of complaint'),
        note: {
            en: 'Dear Sir or Madam, · I am writing to complain about… · Yours faithfully,',
            vi: 'Chào, vì sao viết, chuyện gì sai, muốn gì, chào cuối. Chưa biết tên người nhận thì mở Dear Sir or Madam, kết Yours faithfully.',
        },
    },
    {
        title: t('Nhờ lịch sự', 'Ask politely'),
        note: {
            en: 'Could you please repair the wand?',
            vi: 'Could you (please) + động từ, không có to. Nhờ vậy lịch sự hơn can you, và hơn hẳn ra lệnh.',
        },
    },
    {
        title: t('Cỡ nào, bao nhiêu', 'How big, how much'),
        note: {
            en: 'bigger than · as small as · too much flour · high enough',
            vi: 'Tính từ ngắn thêm -er than. Bằng nhau thì as … as. Không đếm được thì too much. Enough đứng sau tính từ.',
        },
    },
];
export const tip = t(
    'Mỗi câu đúng in lên Trang Giấy, và chỗ đó hết tấn công được. Bu có ba cục tẩy làm khiên. Hết tẩy thì luyện ba câu rồi đánh lại hiệp đó.',
    'Every right sentence is printed on the Page, and that part cannot attack any more. Three erasers are your shield. Without them, you practise and begin this round again.',
);
export const outcome = {
    title: t('Chợ mở cửa lại!', 'The market is open again!'),
    known: [
        t(
            'Chú Long ngồi lên làm đũa nứt, rồi giấu vì ngượng. Giờ ai cũng biết và không ai giận.',
            'Mr. Long broke the wand and hid it because he was embarrassed. Nobody is angry.',
        ),
        t(
            'Xưởng gửi sợi dây buộc đũa. Mọi món về đúng cỡ.',
            'The factory sent a string for the wand. Everything has the right size again.',
        ),
    ],
    open: t(
        'Ai bỏ mảnh vé vào phong bì?',
        'Who put the piece of the ticket into the envelope?',
    ),
    next: t(
        'Mặt sau tấm vé có cái loa. Đò ra hòn đảo có cái loa đang chờ ngoài bến.',
        'There is a loudspeaker on the back. The ferry to the island with the loudspeaker is waiting.',
    ),
};
