/** Everything that is said and asked in chapter 1. The sentences of the script, word for word. */
import type { Line, Text } from '../../../data/types';
import type { Pick3, Reaction, Say } from '../kit/task';

const line =
    (who: Line['who']) =>
    (en: string, vi: string): Line => ({ who, en, vi });
const bu = line('bu');
const phuc = line('phuc');
const nga = line('nga');
const na = line('na');
const long = line('long');
const t = (vi: string, en: string): Text => ({ en, vi });

export const said = {
    grows: phuc(
        "Don't just stand there! The dough is growing!",
        'Đừng đứng đó nữa! Bột đang phồng lên kìa!',
    ),
    wand: long(
        'Take the wand, Bu. But be careful. Say exactly what you want.',
        'Cầm đũa đi Bu. Nhưng cẩn thận. Muốn gì phải nói cho đúng.',
    ),
    matters: bu(
        'How much? How many? It matters here!',
        'Bao nhiêu? Mấy cái? Ở đây nói sai là to chuyện!',
    ),
    oneBag: phuc('Just one bag.', 'Một bao thôi.'),
    few: phuc('Only a few. Three or four.', 'Vài quả thôi. Ba bốn quả.'),
    milk: phuc(
        "There's a little milk on the shelf, but it isn't enough.",
        'Trên kệ còn một ít sữa, nhưng không đủ.',
    ),
    everywhere: nga(
        "I don't have much time. My bananas are everywhere!",
        'Cô không có nhiều thời gian đâu. Chuối của cô văng khắp nơi!',
    ),
    door: phuc(
        "It's at the door! Everybody out!",
        'Nó tới cửa rồi! Mọi người ra ngoài!',
    ),
    smells: phuc(
        'It smells wonderful. Would you like some cake?',
        'Thơm quá. Cháu ăn bánh không?',
    ),
    yes: bu('Yes, please! Just a small piece.', 'Có ạ! Một miếng nhỏ thôi.'),
    list: phuc(
        'I lost my shopping list in the dough. Could you write a new one?',
        'Bác mất giấy đi chợ trong khối bột rồi. Cháu viết giúp tờ mới nhé?',
    ),
    down: na(
        "Hey! Down here! Don't step on me!",
        'Này! Dưới này! Đừng giẫm lên mình!',
    ),
    biscuit: bu('Who said that? The biscuit?', 'Ai nói vậy? Cái bánh quy à?'),
    noGarlic: phuc('NO garlic!', 'KHÔNG tỏi!'),
    // Not in the script: what Bu has found out, and what that is for
    apple: bu(
        'The apple rolled in here. What is that noise?',
        'Quả táo lăn vào đây. Tiếng gì thế nhỉ?',
    ),
    smaller: bu(
        'The dough is smaller! Now the eggs.',
        'Bột xẹp bớt rồi! Giờ tới trứng.',
    ),
    nowMilk: bu('That helps! Now the milk.', 'Đỡ rồi! Giờ tới sữa.'),
    salt: phuc(
        'Oh no! All my salt fell into the bowl!',
        'Ôi không! Cả hũ muối rơi vào thau rồi!',
    ),
    pinch: bu(
        'Only a little salt now. But what is on the floor?',
        'Giờ chỉ còn một ít muối. Nhưng cái gì trên sàn thế kia?',
    ),
    three: nga(
        'Three bananas are left. Take them!',
        'Còn đúng ba quả. Cháu cầm lấy đi!',
    ),
    ready: phuc(
        'Now it is a cake! Push the bowl into the oven!',
        'Giờ nó là bánh rồi! Đẩy thau vào lò đi cháu!',
    ),
    thanks: phuc(
        'Now I can buy the right things. Thank you!',
        'Giờ bác mua đúng món rồi. Cảm ơn cháu!',
    ),
} as const;

/** Read on the wall, not said. */
export const RECIPE = {
    title: t('Bánh chuối', 'Banana cake'),
    rows: [
        {
            id: 'flour',
            en: '? flour',
            hidden: true,
            done: 'a bag of flour',
            vi: 'một bao bột mì',
        },
        {
            id: 'eggs',
            en: '? eggs',
            hidden: true,
            done: 'a few eggs',
            vi: 'vài quả trứng',
        },
        {
            id: 'milk',
            en: 'Two bottles of milk',
            done: 'Two bottles of milk',
            vi: 'hai chai sữa',
        },
        {
            id: 'salt',
            en: 'A little salt',
            done: 'A little salt',
            vi: 'một ít muối',
        },
        {
            id: 'bananas',
            en: 'Three bananas',
            done: 'Three bananas',
            vi: 'ba quả chuối',
        },
        {
            id: 'garlic',
            en: 'NO garlic!',
            done: 'NO garlic!',
            vi: 'KHÔNG tỏi!',
        },
    ],
} as const;
export type Row = (typeof RECIPE.rows)[number]['id'];

/** The wand does not understand you. */
const smoke = (reason: Text): Reaction => ({
    lines: [bu("It didn't understand me.", 'Nó không hiểu mình.')],
    reason,
    shows: 'smoke',
});
const what = (en: string, vi: string, reason: Text): Reaction => ({
    lines: [phuc(en, vi)],
    reason,
});

const TO_PHUC = t('Hỏi bác Phúc', 'Ask Mr. Phuc');
const TO_WAND = t('Nói với đũa', 'Tell the wand');

export const tasks = {
    G1: {
        kind: 'say',
        id: 'G1',
        item: TO_PHUC,
        why: t(
            'Bột che mất công thức. Hỏi xem cần bao nhiêu bột mì.',
            'The dough covers the recipe. Ask about the flour.',
        ),
        meaning: 'Bác cần bao nhiêu bột mì?',
        pieces: ['do you need', 'how much', 'flour', 'how many'],
        answer: ['how much', 'flour', 'do you need'],
        page: 0,
        reason: t(
            'Bột mì không đếm từng cái được, nên hỏi bằng how much.',
            'You cannot count flour, so you ask how much.',
        ),
        slips: [
            {
                when: /^How many flour do you need/,
                lines: [
                    phuc(
                        'One, two, three... nine million?',
                        'Một, hai, ba... chín triệu?',
                    ),
                ],
                reason: t(
                    'How many là hỏi số đếm, nên bác đếm từng hạt bột. Bột mì không đếm được: how much.',
                    'How many asks for a number, so he counts every grain.',
                ),
            },
            {
                when: /^How (much|many) do you need\?$/,
                free: true,
                ...what(
                    'How much what?',
                    'Bao nhiêu cái gì cơ?',
                    t(
                        'Câu này chưa nói tới bột mì, nên bác không biết Bu hỏi món nào.',
                        'Say flour too, or he does not know what you mean.',
                    ),
                ),
            },
            {
                when: /^Do you need flour\?$/,
                free: true,
                ...what(
                    'Yes, I do! But how much?',
                    'Cần chứ! Nhưng bao nhiêu?',
                    t(
                        'Câu này chỉ hỏi có cần không. Bu phải hỏi cần bao nhiêu.',
                        'This only asks if he needs it. Ask about the amount.',
                    ),
                ),
            },
        ],
        other: what(
            'What did you say?',
            'Cháu nói gì cơ?',
            t(
                'Thứ tự của câu hỏi: how much + tên món + do you need.',
                'The order is: how much + the thing + do you need.',
            ),
        ),
    },
    flour: {
        kind: 'pick',
        id: 'flour',
        item: TO_WAND,
        why: t(
            'Bác cần một bao bột. Nói sao cho đũa hiểu đúng?',
            'He needs one bag. How do you tell the wand?',
        ),
        meaning: 'một bao bột mì',
        page: 1,
        reason: t(
            'Bột mì không đếm được, nên đếm bằng bao: a bag of flour.',
            'You cannot count flour, so you count bags.',
        ),
        options: [
            {
                text: 'a flour',
                lines: [
                    phuc(
                        "That's a flower. Very pretty. Very wrong.",
                        'Đó là bông hoa. Rất đẹp. Rất sai.',
                    ),
                ],
                reason: t(
                    'Flour không đi với a. Nghe a flour, đũa tưởng là a flower: một bông hoa.',
                    'Flour takes no a. The wand hears a flower.',
                ),
                shows: 'flower',
            },
            { text: 'a bag of flour', right: true },
            {
                text: 'some flours',
                ...smoke(
                    t(
                        'Flour không có -s, vì bột mì không đếm được.',
                        'Flour has no -s, because you cannot count it.',
                    ),
                ),
            },
        ],
    },
    G2: {
        kind: 'say',
        id: 'G2',
        item: TO_PHUC,
        why: t(
            'Dòng thứ hai cũng bị che. Hỏi xem cần mấy quả trứng.',
            'The second line is covered too. Ask about the eggs.',
        ),
        meaning: 'Bác cần mấy quả trứng?',
        pieces: ['eggs', 'how much', 'do you need', 'how many'],
        answer: ['how many', 'eggs', 'do you need'],
        page: 0,
        reason: t(
            'Trứng đếm được từng quả, nên hỏi bằng how many.',
            'You can count eggs, so you ask how many.',
        ),
        slips: [
            {
                when: /^How much eggs do you need/,
                lines: [
                    phuc(
                        'How much? Is it a soup now?',
                        'Bao nhiêu á? Giờ nó là súp à?',
                    ),
                ],
                reason: t(
                    'How much dùng cho thứ không đếm được, như súp. Trứng đếm được từng quả: how many.',
                    'How much is for things like soup. You can count eggs.',
                ),
                shows: 'eggSoup',
            },
            {
                when: /^How (much|many) do you need\?$/,
                free: true,
                ...what(
                    'How many what?',
                    'Mấy cái gì cơ?',
                    t(
                        'Câu này chưa nói tới trứng.',
                        'You have not said eggs yet.',
                    ),
                ),
            },
            {
                when: /^Do you need eggs\?$/,
                free: true,
                ...what(
                    'Of course! But how many?',
                    'Tất nhiên! Nhưng mấy quả?',
                    t(
                        'Câu này chỉ hỏi có cần không. Bu phải hỏi cần mấy quả.',
                        'This only asks if he needs them. Ask for the number.',
                    ),
                ),
            },
        ],
        other: what(
            'What did you say?',
            'Cháu nói gì cơ?',
            t(
                'Thứ tự của câu hỏi: how many + tên món + do you need.',
                'The order is: how many + the thing + do you need.',
            ),
        ),
    },
    eggs: {
        kind: 'pick',
        id: 'eggs',
        item: TO_WAND,
        why: t(
            'Bác cần vài quả trứng, ba bốn quả thôi.',
            'He needs three or four eggs.',
        ),
        meaning: 'vài quả trứng',
        page: 1,
        reason: t(
            'Trứng đếm được, nên vài quả là a few, và eggs có -s.',
            'You can count eggs: a few, with -s.',
        ),
        options: [
            {
                text: 'a little eggs',
                ...smoke(
                    t(
                        'A little chỉ đi với thứ không đếm được. Trứng đếm được: a few.',
                        'A little is for what you cannot count. Eggs: a few.',
                    ),
                ),
            },
            {
                text: 'much eggs',
                ...smoke(
                    t(
                        'Much không đi với trứng, vì trứng đếm được. Mà much cũng là nhiều, bác chỉ cần vài quả.',
                        'Much does not go with eggs, and he needs only three or four.',
                    ),
                ),
            },
            { text: 'a few eggs', right: true },
        ],
    },
    G3: {
        kind: 'say',
        id: 'G3',
        item: TO_WAND,
        why: t(
            'Công thức ghi: Two bottles of milk. Lấy sữa cho bác.',
            'The recipe says: Two bottles of milk.',
        ),
        meaning: 'Cho hai chai sữa.',
        end: '.',
        pieces: ['bottle', 'milk', 'two', 'please', 'of', 'bottles'],
        answer: ['two', 'bottles', 'of', 'milk', 'please'],
        also: [
            ['two', 'bottles', 'of', 'milk'],
            ['please', 'two', 'bottles', 'of', 'milk'],
        ],
        page: 1,
        reason: t(
            'Sữa không đếm được nên đếm bằng chai. Hai chai thì bottles có -s, rồi of milk.',
            'You cannot count milk, so you count bottles: two bottles of milk.',
        ),
        slips: [
            {
                when: /two bottle of milk/i,
                lines: [
                    phuc(
                        "That's one bottle with two heads.",
                        'Đó là một chai có hai đầu.',
                    ),
                ],
                reason: t(
                    'Từ hai chai trở lên phải có -s: two bottles. Thiếu -s, đũa làm một chai hai cổ.',
                    'Two needs -s: bottles. Without it you get one with two necks.',
                ),
                shows: 'twoNecks',
            },
            {
                when: /^(Please, )?bottles of milk(, please)?\.$/i,
                free: true,
                ...what(
                    'How many bottles? Look at the recipe!',
                    'Mấy chai? Xem công thức kìa!',
                    t(
                        'Câu này chưa nói mấy chai.',
                        'You have not said how many.',
                    ),
                ),
            },
            {
                when: /^(Please, )?two bottles(, please)?\.$/i,
                free: true,
                ...what(
                    'Two bottles of what?',
                    'Hai chai gì cơ?',
                    t(
                        'Câu này chưa nói trong chai có gì: of milk.',
                        'Say what is in them: of milk.',
                    ),
                ),
            },
            {
                when: /^(Please )?milk(, please)?\.$/i,
                free: true,
                ...what(
                    'How much milk? Look at the recipe!',
                    'Bao nhiêu sữa? Xem công thức kìa!',
                    t(
                        'Câu này chưa nói bao nhiêu. Công thức ghi hai chai.',
                        'Say how much: the recipe says two bottles.',
                    ),
                ),
            },
        ],
        other: smoke(
            t(
                'Nói số chai trước, rồi of, rồi mới tới sữa: số + bottles + of + milk.',
                'First the number, then bottles, then of milk.',
            ),
        ),
    },
    G4: {
        kind: 'say',
        id: 'G4',
        item: TO_WAND,
        why: t(
            'Muối thành núi trong thau. Kêu với đũa là nhiều quá để nó bớt đi.',
            'There is a mountain of salt in the bowl. Tell the wand that it is over the limit.',
        ),
        meaning: 'Trong thau nhiều muối quá.',
        end: '.',
        pieces: [
            'salt',
            'too many',
            'in the bowl',
            'is',
            'there',
            'are',
            'too much',
        ],
        answer: ['there', 'is', 'too much', 'salt', 'in the bowl'],
        also: [
            ['there', 'is', 'too much', 'salt'],
            ['in the bowl', 'there', 'is', 'too much', 'salt'],
        ],
        page: 2,
        reason: t(
            'Muối không đếm được: too much, và đi với there is.',
            'You cannot count salt: too much, with there is.',
        ),
        slips: [
            {
                when: /there is too many salt/i,
                lines: [phuc("You can't count it!", 'Cái đó có đếm được đâu!')],
                reason: t(
                    'Too many dùng cho thứ đếm được, nên muối xếp hàng chờ đếm. Muối thì too much.',
                    'Too many is for things you count, so the salt queues up.',
                ),
                shows: 'saltQueue',
            },
            {
                when: /there are too (much|many) salt/i,
                lines: [
                    bu(
                        'Salt is one thing, not many.',
                        'Muối là một thứ, không phải nhiều thứ.',
                    ),
                ],
                reason: t(
                    'Muối không đếm được nên đi với is: there is too much salt.',
                    'Salt goes with is, because you cannot count it.',
                ),
                shows: 'hiss',
            },
            {
                when: /^(In the bowl )?there is salt( in the bowl)?\.$/i,
                free: true,
                ...what(
                    'Yes, I can see that! But is it the right amount?',
                    'Ừ, bác thấy rồi! Nhưng lượng đó đúng chưa?',
                    t(
                        'Câu này chỉ nói là có muối. Bu phải nói là nhiều quá.',
                        'This only says there is salt. Say that it is over the limit.',
                    ),
                ),
            },
        ],
        other: smoke(
            t(
                'Bắt đầu bằng there is, rồi tới lượng, rồi tới muối.',
                'Start with there is, then the amount, then the salt.',
            ),
        ),
    },
    G5: {
        kind: 'say',
        id: 'G5',
        item: TO_WAND,
        why: t(
            'Chuối rơi đầy sàn, ai cũng trượt. Bánh chỉ cần ba quả.',
            'Bananas all over the floor, and the cake needs only three.',
        ),
        meaning: 'Trên sàn nhiều chuối quá.',
        end: '.',
        pieces: [
            'on the floor',
            'too much',
            'are',
            'bananas',
            'there',
            'is',
            'too many',
        ],
        answer: ['there', 'are', 'too many', 'bananas', 'on the floor'],
        also: [
            ['there', 'are', 'too many', 'bananas'],
            ['on the floor', 'there', 'are', 'too many', 'bananas'],
        ],
        page: 2,
        reason: t(
            'Chuối đếm được từng quả: too many, và đi với there are.',
            'You can count bananas: too many, with there are.',
        ),
        slips: [
            {
                when: /there (are|is) too much bananas/i,
                lines: [
                    phuc(
                        "Now it's too much banana!",
                        'Giờ thì là quá nhiều chuối nghiền!',
                    ),
                ],
                reason: t(
                    'Too much dùng cho thứ không đếm được, nên chuối dính thành một khối. Đếm từng quả thì too many.',
                    'Too much is for what you cannot count, so they become one lump.',
                ),
                shows: 'bananaLump',
            },
            {
                when: /there is too many bananas/i,
                ...smoke(
                    t(
                        'Nhiều quả chuối thì đi với are: there are too many bananas.',
                        'Many bananas go with are.',
                    ),
                ),
            },
            {
                when: /^(On the floor )?there are bananas( on the floor)?\.$/i,
                free: true,
                lines: [
                    nga(
                        'I know! A few? Or too many?',
                        'Cô biết rồi! Vài quả? Hay nhiều quá?',
                    ),
                ],
                reason: t(
                    'Câu này chỉ nói là có chuối. Bu phải nói là nhiều quá.',
                    'This only says there are bananas. Say that it is over the limit.',
                ),
            },
        ],
        other: smoke(
            t(
                'Bắt đầu bằng there are, rồi tới lượng, rồi tới chuối.',
                'Start with there are, then the amount, then the bananas.',
            ),
        ),
    },
    G6: {
        kind: 'say',
        id: 'G6',
        item: TO_WAND,
        why: t(
            'Củ tỏi lăn tới thau! Công thức ghi KHÔNG tỏi. Nói là mình không cần.',
            'The garlic rolls to the bowl! Say that we do not want it.',
        ),
        meaning: 'Mình không cần tỏi.',
        end: '.',
        pieces: ['any', 'we', 'garlic', "don't", 'a', 'need'],
        answer: ['we', "don't", 'need', 'any', 'garlic'],
        also: [['we', "don't", 'need', 'garlic']],
        page: 3,
        reason: t(
            "Tỏi ở đây không đếm được. Sau don't dùng any, nghĩa là không chút nào.",
            "You do not count garlic here. After don't comes any.",
        ),
        slips: [
            {
                when: /^We don't need a garlic/,
                lines: [
                    bu(
                        'Not one garlic... but what about three?',
                        'Không cần một củ... thế còn ba củ?',
                    ),
                ],
                reason: t(
                    'A garlic nghĩa là một củ, nên đũa đổi thành ba củ. Không cần chút nào thì nói any garlic.',
                    'A means one, so the wand makes three. Say any garlic.',
                ),
                shows: 'threeGarlics',
            },
            {
                when: /^We need/,
                lines: [
                    phuc('No, we do NOT need it!', 'Không, mình KHÔNG cần nó!'),
                ],
                reason: t(
                    "Câu này nói là mình cần tỏi. Thêm don't trước need.",
                    "This says that we need it. Put don't before need.",
                ),
                shows: 'threeGarlics',
            },
        ],
        other: smoke(
            t(
                "Thứ tự: we + don't + need + any + garlic.",
                "The order is: we + don't + need + any + garlic.",
            ),
        ),
    },
    listMilk: {
        kind: 'pick',
        id: 'listMilk',
        item: t('Giấy đi chợ: sữa', 'Shopping list: milk'),
        why: t(
            'Bác cần hai chai sữa. Dán mẩu nào?',
            'He needs two bottles. Which one is right?',
        ),
        meaning: 'hai chai sữa',
        page: 1,
        reason: t(
            'Sữa không đếm được nên đếm bằng chai; hai chai thì có -s.',
            'You cannot count milk, so you count bottles; two takes -s.',
        ),
        options: [
            {
                text: 'two milks',
                reason: t(
                    'Milk không có -s, vì sữa không đếm được. Phải đếm bằng chai.',
                    'Milk has no -s. Count the bottles.',
                ),
            },
            {
                text: 'two bottle of milk',
                reason: t(
                    'Hai chai thì bottles phải có -s.',
                    'Two bottles need -s.',
                ),
            },
            { text: 'two bottles of milk', right: true },
        ],
    },
    listEggs: {
        kind: 'pick',
        id: 'listEggs',
        item: t('Giấy đi chợ: trứng', 'Shopping list: eggs'),
        why: t('Bác cần vài quả trứng.', 'He needs three or four eggs.'),
        meaning: 'vài quả trứng',
        page: 1,
        reason: t(
            'Trứng đếm được: a few, và có -s.',
            'You can count eggs: a few, with -s.',
        ),
        options: [
            { text: 'a few eggs', right: true },
            {
                text: 'a little eggs',
                reason: t(
                    'A little chỉ đi với thứ không đếm được. Trứng đếm được: a few.',
                    'A little is for what you cannot count.',
                ),
            },
            {
                text: 'six egg',
                reason: t(
                    'Sáu quả thì eggs phải có -s. Mà bác cũng chỉ cần ba bốn quả.',
                    'Six eggs need -s, and he needs only three or four.',
                ),
            },
        ],
    },
    listSalt: {
        kind: 'pick',
        id: 'listSalt',
        item: t('Giấy đi chợ: muối', 'Shopping list: salt'),
        why: t(
            'Bác cần một ít muối, đừng để thành núi nữa.',
            'He needs only a pinch of salt.',
        ),
        meaning: 'một ít muối',
        page: 1,
        reason: t(
            'Muối không đếm được: a little.',
            'You cannot count salt: a little.',
        ),
        options: [
            {
                text: 'a few salt',
                reason: t(
                    'A few chỉ đi với thứ đếm được. Muối không đếm được: a little.',
                    'A few is for things you can count.',
                ),
            },
            { text: 'a little salt', right: true },
            {
                text: 'many salt',
                reason: t(
                    'Many chỉ đi với thứ đếm được, mà cũng có nghĩa là nhiều.',
                    'Many is for things you can count, and it means a lot.',
                ),
            },
        ],
    },
} satisfies Record<string, Say | Pick3>;
export const ALL = Object.values(tasks);
export const LIST = [tasks.listMilk, tasks.listEggs, tasks.listSalt];

export const hints = {
    phuc: bu(
        'Mr. Phuc knows the recipe.',
        'Bác Phúc thuộc công thức. Hỏi bác thử xem.',
    ),
    bowl: bu(
        'This goes into the bowl.',
        'Món này phải bỏ vào thau, giữa khối bột.',
    ),
    push: bu(
        'I can push it from behind.',
        'Đứng phía nam cái thau rồi giữ phím đi lên, thau sẽ trượt vào lò.',
    ),
};

export const grammar: readonly { title: Text; note: Text }[] = [
    {
        title: t('Hỏi bao nhiêu', 'How much? How many?'),
        note: {
            en: 'How much flour? How many eggs?',
            vi: 'how much + thứ không đếm được (bột, sữa, muối). how many + thứ đếm được, có -s (trứng, chuối).',
        },
    },
    {
        title: t('Nói lượng', 'Saying the amount'),
        note: {
            en: 'a bag of flour · two bottles of milk · a few eggs · a little salt',
            vi: 'Không đếm được thì đếm bằng bao, bằng chai. a few: vài (đếm được). a little: một ít (không đếm được).',
        },
    },
    {
        title: t('Nhiều quá', 'Too much, too many'),
        note: {
            en: 'There is too much salt. There are too many bananas.',
            vi: 'there is + too much (không đếm được). there are + too many (đếm được, có -s).',
        },
    },
    {
        title: t('Không cần chút nào', 'Not any'),
        note: {
            en: "We don't need any garlic.",
            vi: "Sau don't dùng any: không chút nào, không cái nào.",
        },
    },
];
export const tip = t(
    'Đũa làm đúng từng chữ Bu nói. Khối bột chỉ phồng khi Bu đang đi, không phồng lúc Bu đang nghĩ.',
    'The wand does exactly what you say. The dough grows only while you walk, not while you think.',
);
export const outcome = {
    title: t('Khối bột đã thành bánh!', 'The dough is a cake!'),
    known: [
        t(
            'Đũa thần làm đúng từng chữ người ta nói, nên nói sai lượng là ra chuyện.',
            'The wand does exactly what you say, so a wrong amount makes trouble.',
        ),
        t(
            'Bác Phúc có giấy đi chợ mới: two bottles of milk, a few eggs, a little salt.',
            'Mr. Phuc has a new shopping list.',
        ),
    ],
    open: t(
        'Trên cái bánh quy có một cô bé cao bằng ngón tay. Ai đã thu nhỏ bạn ấy?',
        'There is a girl on the biscuit, as small as a finger. Who made her so small?',
    ),
    next: t(
        'Làm bài học 1, rồi sang màn 2 nghe cô bé kể chuyện.',
        'Do lesson 1. In chapter 2 the girl tells her story.',
    ),
};
