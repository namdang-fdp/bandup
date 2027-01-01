/** Everything that is said and asked in chapter 4. The sentences of the script, word for word. */
import type { Line, Text } from '../../../data/types';
import type { Reaction, Say, Slip } from '../kit/task';

const line =
    (who: Line['who']) =>
    (en: string, vi: string): Line => ({ who, en, vi });
const bu = line('bu');
const na = line('na');
const nga = line('nga');
const phuc = line('phuc');
const long = line('long');
const page = line('page');
const t = (vi: string, en: string): Text => ({ en, vi });

export const said = {
    halves: na(
        'One half is yellow, and the other half is blue.',
        'Một nửa vàng, nửa kia xanh.',
    ),
    hear: long(
        'The yellow half only hears "too". The blue half only hears "enough".',
        'Nửa vàng chỉ nghe được "too". Nửa xanh chỉ nghe được "enough".',
    ),
    everybody: bu(
        'Everybody complained, but nobody wrote to the factory.',
        'Ai cũng phàn nàn, mà không ai viết cho xưởng.',
    ),
    roof: nga('The roof is coming down!', 'Mái đang sập xuống kìa!'),
    cake: phuc(
        "I'm not leaving without my cake!",
        'Không có bánh thì bác không đi đâu!',
    ),
    see: bu('I can see the way out now!', 'Giờ mình thấy lối ra rồi!'),
    open: na("It's open! Everybody, this way!", 'Mở rồi! Mọi người, lối này!'),
    carrots: nga('My carrots are strong enough!', 'Cà rốt của cô đủ chắc!'),
    me: long('It was me. I sat on the wand.', 'Là chú. Chú ngồi lên cây đũa.'),
    apples: long(
        "Mrs. Nga's apples weren't big enough to sell. I wanted to help.",
        'Táo của cô Nga không đủ to để bán. Chú muốn giúp.',
    ),
    ashamed: long(
        'Then I was too embarrassed to tell anybody.',
        'Rồi chú ngượng quá, không dám nói với ai.',
    ),
    good: nga(
        'Oh, Long. My apples were good enough.',
        'Trời ơi, Long. Táo của tôi vậy là tốt rồi.',
    ),
    write: bu(
        "Let's write to the factory. Is there any paper?",
        'Mình viết cho xưởng đi. Có giấy không ạ?',
    ),
    book: nga(
        "There's the complaint book. Nobody has ever used it.",
        'Có cuốn sổ góp ý. Chưa ai dùng bao giờ.',
    ),
    nobody: page(
        'Nobody. Not one word. Not in twenty years.',
        'Không một ai. Không một chữ. Suốt hai mươi năm.',
    ),

    // Not in the script: what comes next, and why
    counter: long(
        'People bring their things back. Look at the notes on the table.',
        'Khách đem trả đồ hoài. Xem mấy mẩu giấy trên bàn đi.',
    ),
    stuck: phuc(
        "Help! I'm in the door, and I can't move!",
        'Cứu với! Bác mắc ở cửa, không nhúc nhích được!',
    ),
    low: nga(
        "It's nearly on my hat! Do something!",
        'Sắp đụng nón cô rồi! Làm gì đi cháu!',
    ),
    dark: na(
        "The lamps are tiny. They can't find the way out.",
        'Đèn bé xíu. Mọi người không tìm được lối ra.',
    ),
    window: na(
        'They can climb out of that window. But look at the rope!',
        'Họ leo ra cửa sổ kia được. Nhưng nhìn sợi dây kìa!',
    ),
    gate: na(
        "Everybody is waiting at the gate. I can't reach the lock!",
        'Mọi người đang chờ ở cổng. Mình không với tới cái chốt!',
    ),
    bump: na('Ouch! Look up, Bu!', 'Ui! Nhìn lên trên, Bu!'),
    box: long(
        'This is the box of the wand. There is a paper in it.',
        'Hộp đựng cây đũa đây. Trong hộp có một tờ giấy.',
    ),
    customers: nga(
        'More customers are coming! Put a note on the gate, please.',
        'Khách lại sắp tới! Dán giúp cô tờ giấy lên cổng nhé.',
    ),
} satisfies Record<string, Line>;

/** What people brought back, and what they wrote. */
export type Ware = 'shoes' | 'scarf' | 'button';
export const notes: readonly {
    id: string;
    item: Ware;
    /** Nobody says it: it is written on a piece of paper. */
    text: Line;
    reason: Text;
    /** Why it is not one of the others. */
    wrong: Partial<Record<Ware, Text>>;
}[] = [
    {
        id: 'note1',
        item: 'scarf',
        text: bu(
            "It's too long. My whole family can wear it at the same time.",
            'Nó dài quá. Cả nhà tôi mặc cùng lúc được.',
        ),
        reason: t(
            'Too long là dài quá: cái khăn mười mét.',
            'Too long: that is the scarf of ten metres.',
        ),
        wrong: {
            shoes: t(
                'Giấy viết long, là dài. Đôi giày này bé tí, không dài.',
                'The note says long. These shoes are tiny.',
            ),
            button: t(
                'Giấy viết wear, là mặc hay quàng lên người. Cúc áo thì không quàng được.',
                'The note says wear. Nobody wears one button.',
            ),
        },
    },
    {
        id: 'note2',
        item: 'shoes',
        text: bu(
            "I can't wear these. They aren't big enough for a doll!",
            'Tôi không mang được. Búp bê mang còn không vừa!',
        ),
        reason: t(
            "Aren't big enough là không đủ to, tức là nhỏ quá: đôi giày tí hon.",
            "Aren't big enough means too small: the tiny shoes.",
        ),
        wrong: {
            scarf: t(
                "Aren't big enough là không đủ to. Cái khăn thì dài quá chứ không nhỏ.",
                "Aren't big enough means too small. The scarf is too long.",
            ),
            button: t(
                "Aren't big enough là không đủ to. Cái cúc này thì to quá.",
                "Aren't big enough means too small. This button is huge.",
            ),
        },
    },
    {
        id: 'note3',
        item: 'button',
        text: bu(
            "It's too heavy to lift, and I only wanted one button.",
            'Nặng quá không nhấc nổi, mà tôi chỉ cần một cái cúc.',
        ),
        reason: t(
            'Too heavy to lift là nặng quá không nhấc nổi: cái cúc to bằng cái bàn.',
            'Too heavy to lift: the button as big as a table.',
        ),
        wrong: {
            shoes: t(
                'Too heavy to lift là nặng quá không nhấc nổi. Đôi giày này nhẹ tênh.',
                'Too heavy to lift? These shoes weigh nothing.',
            ),
            scarf: t(
                'Khách chỉ cần một button, là cái cúc. Đây là cái khăn.',
                'They wanted one button. This is a scarf.',
            ),
        },
    },
];

const WAND = t('Nói với đũa', 'Tell the wand');
const slip = (when: RegExp, reaction: Reaction): Slip => ({
    when,
    ...reaction,
});
const what = (reason: Text): Reaction => ({
    lines: [na('Too what? Enough what?', 'Quá cái gì? Đủ cái gì?')],
    reason,
});
const around = (reason: Text): Reaction => ({
    lines: [na('Turn the words around!', 'Đổi chỗ hai từ đi!')],
    reason,
    shows: 'creaks',
});

export const tasks = {
    G1: {
        kind: 'say',
        id: 'G1',
        item: WAND,
        why: t(
            'Bác Phúc ôm cái bánh to, kẹt ở cửa. Nói là cửa chưa đủ rộng, nửa xanh sẽ nghe.',
            'Mr. Phuc and his cake are stuck. Say the door needs to be wider: the blue half listens.',
        ),
        meaning: 'Cái cửa không đủ rộng.',
        end: '.',
        pieces: ['too', 'enough', "isn't", 'the door', 'wide'],
        answer: ['the door', "isn't", 'wide', 'enough'],
        page: 1,
        reason: t(
            'Enough đứng sau tính từ: wide enough. Thêm isn’t là không đủ rộng.',
            "Enough comes after the adjective: wide enough. With isn't, it is not.",
        ),
        slips: [
            slip(/enough wide/, {
                lines: [
                    phuc(
                        "Put enough after wide! I'm stuck!",
                        'Để enough sau wide! Bác kẹt rồi!',
                    ),
                ],
                reason: t(
                    'Enough đứng sau tính từ: wide enough, không phải enough wide.',
                    'Enough comes after the adjective: wide enough.',
                ),
                shows: 'blinks',
            }),
            slip(/^The door isn't too wide\.$/, {
                lines: [
                    phuc(
                        "I know it isn't! That's the problem!",
                        'Thì đúng là nó không rộng quá! Khổ vì thế đấy!',
                    ),
                ],
                reason: t(
                    'Câu này nghĩa là cửa không rộng quá: đúng, nhưng không giúp gì. Cần nói cửa không đủ rộng.',
                    'True, but it does not help. Say that it is not wide enough.',
                ),
            }),
        ],
        other: what(
            t(
                'Câu đủ là: the door, rồi isn’t, rồi rộng, rồi enough.',
                "Say the door + isn't + the adjective + enough.",
            ),
        ),
    },
    G2: {
        kind: 'say',
        id: 'G2',
        item: WAND,
        why: t(
            'Mái sắp chạm đầu mọi người. Nói là mái thấp quá, nửa vàng sẽ nghe.',
            'The roof is nearly on our heads. Say there is a problem with it: the yellow half listens.',
        ),
        meaning: 'Cái mái thấp quá.',
        end: '.',
        pieces: ['low', 'too', 'enough', 'the roof', 'is'],
        answer: ['the roof', 'is', 'too', 'low'],
        page: 0,
        reason: t(
            'Too đứng trước tính từ: too low là thấp quá, nên nửa vàng làm nó bớt thấp.',
            'Too comes before the adjective: too low. So the yellow half makes it less low.',
        ),
        slips: [
            slip(/low enough/, {
                lines: [
                    nga(
                        "No! Don't tell it that!",
                        'Đừng! Đừng nói với nó thế!',
                    ),
                ],
                reason: t(
                    'Low enough là đủ thấp rồi, nên mái hạ thêm cho vừa. Thấp quá thì nói too low.',
                    'Low enough means it is fine, so it came down a little more. Say too low.',
                ),
                shows: 'lower',
            }),
        ],
        other: what(
            t(
                'Câu đủ là: the roof, rồi is, rồi too, rồi low.',
                'Say the roof + is + too + the adjective.',
            ),
        ),
    },
    G3: {
        kind: 'say',
        id: 'G3',
        item: WAND,
        why: t(
            'Đèn bé như đom đóm, không thấy đường. Nói là không đủ ánh sáng.',
            'The lamps are as small as fireflies. Say what we need more of.',
        ),
        meaning: 'Không đủ ánh sáng.',
        end: '.',
        pieces: ['light', "isn't", 'there', "aren't", 'enough'],
        answer: ['there', "isn't", 'enough', 'light'],
        page: 1,
        reason: t(
            'Light không đếm được nên dùng there isn’t. Với danh từ, enough đứng trước: enough light.',
            "You can't count light, so it is there isn't. Before a noun: enough light.",
        ),
        slips: [
            slip(/aren't/, {
                lines: [
                    na(
                        'Light is one thing, Bu!',
                        'Ánh sáng là một thứ thôi, Bu!',
                    ),
                ],
                reason: t(
                    'Light ở đây là ánh sáng, không đếm được, nên đi với there isn’t.',
                    "You can't count light here, so say there isn't.",
                ),
                shows: 'flickers',
            }),
            slip(
                /light enough/,
                around(
                    t(
                        'Light là danh từ, nên enough đứng trước nó: enough light.',
                        'Light is a noun here, so enough comes before it: enough light.',
                    ),
                ),
            ),
        ],
        other: what(
            t(
                'Câu đủ là: there isn’t, rồi enough, rồi thứ đang thiếu.',
                "Say there isn't + enough + the thing.",
            ),
        ),
    },
    G4: {
        kind: 'say',
        id: 'G4',
        item: WAND,
        why: t(
            'Dây ngắn, không tới cửa sổ. Nói cho đũa biết nó ngắn quá để làm gì.',
            'The rope does not go up to the window. Tell the wand what is wrong with it.',
        ),
        meaning: 'Sợi dây ngắn quá, không tới cửa sổ.',
        end: '.',
        pieces: [
            'enough short',
            'too short',
            'the rope',
            'the window',
            'to reach',
            'is',
        ],
        answer: ['the rope', 'is', 'too short', 'to reach', 'the window'],
        page: 0,
        reason: t(
            'Too short to reach là ngắn quá nên không tới được. Sau too và tính từ là to cộng động từ.',
            'Too short to reach: it can not reach. After too + adjective comes to + verb.',
        ),
        slips: [
            slip(
                /enough short/,
                around(
                    t(
                        'Không có enough short: enough đứng sau tính từ. Mà ở đây là ngắn quá: too short.',
                        'Enough comes after the adjective. And here the rope is too short.',
                    ),
                ),
            ),
            slip(/^The window is too short to reach the rope\.$/, {
                lines: [
                    na(
                        "The window can't reach anything!",
                        'Cửa sổ thì với tới cái gì được!',
                    ),
                ],
                reason: t(
                    'Cái ngắn là sợi dây, nên nói the rope trước.',
                    'The rope is the short thing, so it comes first.',
                ),
            }),
        ],
        other: what(
            t(
                'Câu đủ là: the rope is too short, rồi to reach, rồi chỗ nó cần tới.',
                'Say the rope is too short + to reach + the place.',
            ),
        ),
    },
    G5: {
        kind: 'say',
        id: 'G5',
        item: WAND,
        why: t(
            'Na không với tới chốt cổng. Nói là Na chưa đủ cao để mở cổng.',
            'Na can not reach the lock of the gate. Say what Na needs to be.',
        ),
        meaning: 'Na không đủ cao để mở cổng.',
        end: '.',
        pieces: [
            'to open',
            "isn't",
            'tall enough',
            'the gate',
            'enough tall',
            'Na',
        ],
        answer: ['Na', "isn't", 'tall enough', 'to open', 'the gate'],
        page: 1,
        reason: t(
            'Tall enough to open là đủ cao để mở: tính từ, rồi enough, rồi to cộng động từ.',
            'Tall enough to open: adjective, then enough, then to + verb.',
        ),
        slips: [
            slip(
                /enough tall/,
                around(
                    t(
                        'Enough đứng sau tính từ: tall enough, không phải enough tall.',
                        'Enough comes after the adjective: tall enough.',
                    ),
                ),
            ),
            slip(/^The gate isn't tall enough to open Na\.$/, {
                lines: [
                    na("I'm not a door, Bu!", 'Mình có phải cái cửa đâu, Bu!'),
                ],
                reason: t(
                    'Người cần cao hơn là Na, nên Na đứng đầu câu. Thứ được mở là the gate.',
                    'Na opens the gate, so Na comes first.',
                ),
            }),
        ],
        other: what(
            t(
                'Câu đủ là: Na isn’t, rồi đủ cao, rồi to open, rồi thứ cần mở.',
                "Say Na isn't + tall enough + to open + the thing.",
            ),
        ),
    },
    notice: {
        kind: 'say',
        id: 'notice',
        item: t('Giấy dán cổng', 'The note on the gate'),
        why: t(
            'Câu đầu in sẵn: hôm nay chợ đóng cửa. Viết thêm vì sao, để khách đừng vào.',
            'It already says that the market is closed. Say why, so nobody comes in.',
        ),
        meaning: 'Nó không đủ an toàn cho khách.',
        end: '.',
        pieces: [
            'for our customers',
            'it',
            'enough safe',
            "isn't",
            'safe enough',
        ],
        answer: ['it', "isn't", 'safe enough', 'for our customers'],
        page: 1,
        reason: t(
            'Enough đứng sau tính từ: safe enough. Rồi tới for và người mình lo cho.',
            'Enough comes after the adjective: safe enough. Then for + the people.',
        ),
        slips: [
            slip(
                /enough safe/,
                around(
                    t(
                        'Enough đứng sau tính từ: safe enough, không phải enough safe.',
                        'Enough comes after the adjective: safe enough.',
                    ),
                ),
            ),
        ],
        other: what(
            t(
                'Câu đủ là: it isn’t, rồi đủ an toàn, rồi cho ai.',
                "Say it isn't + safe enough + for whom.",
            ),
        ),
    },
} satisfies Record<string, Say>;
export const ALL: readonly Say[] = Object.values(tasks);

/** Already on the note when you come. */
export const CLOSED = bu(
    'Sorry, the market is closed today.',
    'Xin lỗi, hôm nay chợ đóng cửa.',
);
/** In the lid of the box: how a letter of complaint is built. The boss asks for the same. */
export const warranty: readonly Line[] = [
    bu(
        'Is your wand broken? Write to us!',
        'Đũa của bạn hỏng? Viết cho chúng tôi!',
    ),
    bu('Tell us what you bought,', 'Cho biết bạn mua gì,'),
    bu('what is wrong,', 'nó bị làm sao,'),
    bu('and what you want us to do.', 'và bạn muốn chúng tôi làm gì.'),
];

export const hints = {
    note: bu(
        'Which one is it? I can read the note again.',
        'Là món nào nhỉ? Mình đọc lại mẩu giấy xem.',
    ),
    run: bu(
        'Quick! Shift makes me faster.',
        'Nhanh lên! Giữ Shift thì chạy nhanh hơn.',
    ),
} satisfies Record<string, Line>;

export const grammar: readonly { title: Text; note: Text }[] = [
    {
        title: t('Quá', 'Too'),
        note: {
            en: 'too low · too short to reach the window',
            vi: 'too đứng trước tính từ: nhiều hơn mức mình muốn, nên có chuyện. Muốn nói không làm được gì thì thêm to cộng động từ.',
        },
    },
    {
        title: t('Đủ', 'Enough'),
        note: {
            en: 'wide enough · enough light · tall enough to open the gate',
            vi: 'enough đứng sau tính từ, nhưng đứng trước danh từ. Không đủ thì thêm isn’t.',
        },
    },
    {
        title: t('Hai nửa đũa', 'Two halves'),
        note: {
            en: 'yellow: too · blue: enough',
            vi: 'Nửa vàng nghe too: món gì quá thì bớt lại. Nửa xanh nghe enough: món gì chưa đủ thì thêm vào.',
        },
    },
];
export const tip = t(
    'Nửa vàng nghe too, nửa xanh nghe enough. Mái xuống thấp dần: coi chừng đèn rơi, và giữ Shift để chạy.',
    'Yellow hears too, blue hears enough. The roof comes down: look out for falling lamps, and hold Shift to run.',
);
export const outcome = {
    title: t('Mọi người ra hết rồi!', 'Everybody is out!'),
    known: [
        t(
            'Chú Long ngồi lên cây đũa làm nó nứt, rồi ngượng quá không dám nói.',
            'Mr. Long sat on the wand. Then he was too embarrassed to say it.',
        ),
        t(
            'Xưởng làm đũa sửa được, nhưng phải viết thư cho họ.',
            'The factory can repair the wand, but somebody has to write.',
        ),
    ],
    open: t(
        'Trang giấy khổng lồ kia muốn gì?',
        'What does the giant page want?',
    ),
    next: t(
        'Làm bài học 4, rồi gặp Trang Giấy Trắng và viết lá thư.',
        'Do lesson 4. Then meet the Blank Page and write the letter.',
    ),
};
