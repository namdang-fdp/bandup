/** Everything that is said and asked in chapter 3. The sentences of the script, word for word. */
import type { Line, Text } from '../../../data/types';
import type { Reaction, Say, Slip } from '../kit/task';

const line =
    (who: Line['who']) =>
    (en: string, vi: string): Line => ({ who, en, vi });
const bu = line('bu');
const na = line('na');
const nga = line('nga');
const long = line('long');
const t = (vi: string, en: string): Text => ({ en, vi });

export const said = {
    hen: na(
        'That hen is more dangerous than a dinosaur.',
        'Con gà đó nguy hiểm hơn cả khủng long.',
    ),
    food: bu("She thinks we're food!", 'Nó tưởng mình là đồ ăn!'),
    weaker: na(
        'The wand is weaker now. Compare one thing with another.',
        'Đũa yếu hơn rồi. Phải so món này với món kia.',
    ),
    gap: bu(
        'This gap is as wide as a river.',
        'Cái khe này rộng như con sông.',
    ),
    faster: na(
        "Run faster! She's the fastest hen in the market!",
        'Chạy nhanh nữa lên! Nó là con gà nhanh nhất chợ!',
    ),
    cute: na(
        "She's so small now! She's cuter than before.",
        'Giờ nó bé tí! Dễ thương hơn lúc nãy.',
    ),
    seen: nga(
        'Has anybody seen my hen? She was here a minute ago.',
        'Có ai thấy con gà của tôi không? Vừa nãy còn ở đây mà.',
    ),
    buttons: long(
        "Oh! You're as small as my buttons!",
        'Ôi! Hai đứa nhỏ bằng cúc áo của chú!',
    ),
    better: bu(
        'Much better! The world is the right size again.',
        'Đỡ hơn nhiều rồi! Thế giới lại đúng cỡ.',
    ),
    him: na(
        "That's him, Bu. That's the man with the stick!",
        'Là chú ấy đó Bu. Người đàn ông cầm cây gậy!',
    ),
    tired: long(
        "The wand isn't broken! It's just... more tired than usual.",
        'Cây đũa có hỏng đâu! Nó chỉ... mệt hơn mọi khi thôi.',
    ),
    crack: bu(
        'Then why is there a crack in it?',
        'Vậy sao trên đũa có vết nứt?',
    ),
    warm: na(
        "It's warm in here. But try again.",
        'Trong này ấm ghê. Nhưng thử lại đi.',
    ),
    myTable: nga('Where did my table go?', 'Cái bàn của tôi đâu rồi?'),

    // Not in the script: what comes next, and why
    plan: na(
        'The clothes shop is over there. Let us cross the floor!',
        'Tiệm quần áo ở đằng kia. Mình băng qua sàn chợ thôi!',
    ),
    climb: na(
        'Boxes everywhere. We can only go over the table.',
        'Toàn là thùng. Chỉ còn đường đi qua mặt bàn.',
    ),
    nest: bu(
        "She put me in her nest! She thinks I'm an egg.",
        'Nó tha mình về ổ! Nó tưởng mình là trứng.',
    ),
    door: na(
        'Look, the clothes shop! We can go under the door.',
        'Kìa, tiệm quần áo! Mình chui qua khe cửa được.',
    ),
    postcard: na(
        'My friend will never believe this. Help me write a postcard!',
        'Kể chắc bạn mình không tin đâu. Giúp mình viết bưu thiếp nhé!',
    ),
    sent: na(
        "Great! And the hen is normal again. She's my friend now.",
        'Tuyệt! Con gà cũng về cỡ cũ rồi. Giờ nó là bạn mình.',
    ),
} satisfies Record<string, Line>;

const WAND = t('Nói với đũa', 'Tell the wand');
const real = (reason: Text): Reaction => ({
    lines: [na('It only knows real words.', 'Nó chỉ hiểu từ có thật thôi.')],
    reason,
    shows: 'bubbles',
});
const than = (reason: Text): Reaction => ({
    lines: [
        na('Bigger? Smaller? Than what?', 'To hơn? Nhỏ hơn? So với cái gì?'),
    ],
    reason,
});
const slip = (when: RegExp, reaction: Reaction): Slip => ({
    when,
    ...reaction,
});

export const tasks = {
    G1: {
        kind: 'say',
        id: 'G1',
        item: WAND,
        why: t(
            'Cái thìa ngắn hơn cái khe một chút. Cho nó dài hơn khe để làm cầu.',
            'The spoon is a little shorter than the gap. Make it a bridge.',
        ),
        meaning: 'Làm cái thìa dài hơn cái khe.',
        end: '.',
        pieces: ['longer', 'the gap', 'make', 'more long', 'than', 'the spoon'],
        answer: ['make', 'the spoon', 'longer', 'than', 'the gap'],
        page: 0,
        reason: t(
            'Long ngắn nên thêm -er, rồi tới than và món đem ra so.',
            'Long is a short word: longer, then than, then the other thing.',
        ),
        slips: [
            slip(
                /more long/,
                real(
                    t(
                        'Long là từ ngắn, chỉ cần thêm -er: longer. Không có more long.',
                        'Long is a short word, so it is longer, not more long.',
                    ),
                ),
            ),
            slip(/^Make the gap longer than the spoon\.$/, {
                lines: [na('Wrong way, Bu!', 'Ngược rồi, Bu ơi!')],
                reason: t(
                    'Món đứng trước longer sẽ dài ra. Bu vừa làm cái khe dài ra, không phải cái thìa.',
                    'What stands before longer gets longer. That was the gap.',
                ),
                shows: 'wider',
            }),
        ],
        other: than(
            t(
                'Câu đủ là: make, rồi món cần đổi, rồi longer than, rồi món đem ra so.',
                'Say make + the thing + longer than + the other thing.',
            ),
        ),
    },
    G2: {
        kind: 'say',
        id: 'G2',
        item: WAND,
        why: t(
            'Nấm thấp, bàn cao. Cho hai thứ cao bằng nhau thì bước sang được.',
            'The mushroom is low and the table is high. Make them the same.',
        ),
        meaning: 'Làm cây nấm cao bằng cái bàn.',
        end: '.',
        pieces: ['the table', 'as high as', 'the mushroom', 'make', 'higher'],
        answer: ['make', 'the mushroom', 'as high as', 'the table'],
        also: [['make', 'the table', 'as high as', 'the mushroom']],
        page: 1,
        reason: t(
            'Bằng nhau thì dùng as ... as: as high as the table.',
            'For the same size you say as ... as: as high as the table.',
        ),
        slips: [
            slip(
                /higher/,
                than(
                    t(
                        'Higher là cao hơn, mà còn thiếu than. Ở đây cần cao bằng: as high as.',
                        'Higher needs than. You want the same height: as high as.',
                    ),
                ),
            ),
        ],
        other: than(
            t(
                'Câu đủ là: make, rồi món cần đổi, rồi as high as, rồi món đem ra so.',
                'Say make + the thing + as high as + the other thing.',
            ),
        ),
    },
    G3: {
        kind: 'say',
        id: 'G3',
        item: WAND,
        limit: 25,
        why: t(
            'Hết đường chạy! Cạnh đây có quả trứng. Cho con gà nhỏ hơn quả trứng.',
            'No way out! There is an egg beside you. Make the hen smaller than that.',
        ),
        meaning: 'Làm con gà nhỏ hơn quả trứng.',
        end: '.',
        pieces: ['than', 'the egg', 'more small', 'smaller', 'make', 'the hen'],
        answer: ['make', 'the hen', 'smaller', 'than', 'the egg'],
        page: 0,
        reason: t(
            'Small ngắn nên thêm -er, rồi tới than và quả trứng đem ra so.',
            'Small is a short word: smaller, then than, then the egg.',
        ),
        slips: [
            slip(
                /more small/,
                real(
                    t(
                        'Small là từ ngắn, chỉ cần thêm -er: smaller. Không có more small.',
                        'Small is a short word, so it is smaller, not more small.',
                    ),
                ),
            ),
            slip(/^Make the egg smaller than the hen\.$/, {
                lines: [na('It already is!', 'Nó vốn nhỏ hơn rồi mà!')],
                reason: t(
                    'Quả trứng vốn nhỏ hơn con gà nên không có gì đổi. Món cần nhỏ đi là the hen.',
                    'The egg is smaller already, so nothing happens. Change the hen.',
                ),
            }),
        ],
        other: than(
            t(
                'Câu đủ là: make, rồi the hen, rồi smaller than, rồi món đem ra so.',
                'Say make + the hen + smaller than + the other thing.',
            ),
        ),
    },
    G4: {
        kind: 'say',
        id: 'G4',
        item: WAND,
        why: t(
            'Xin trở lại cao bằng lúc trước, không hơn không kém.',
            'Ask to be the same size as before, no more and no less.',
        ),
        meaning: 'Làm bọn mình cao như trước.',
        end: '.',
        pieces: ['taller than', 'make', 'before', 'us', 'as tall as'],
        answer: ['make', 'us', 'as tall as', 'before'],
        page: 1,
        reason: t(
            'As tall as before: cao bằng lúc trước.',
            'As tall as before is the same size as before.',
        ),
        slips: [
            slip(/^Make us taller than before\.$/, {
                lines: [na('Ow! Too much!', 'Ối! Quá rồi!')],
                reason: t(
                    'Taller than before là cao hơn cả lúc trước, nên cộc đầu. Cao bằng thì nói as tall as.',
                    'Taller than before is more than before. Say as tall as.',
                ),
                shows: 'attic',
            }),
        ],
        other: than(
            t(
                'Câu đủ là: make us, rồi as tall as, rồi before.',
                'Say make us + as tall as + before.',
            ),
        ),
    },
    cardHen: {
        kind: 'say',
        id: 'cardHen',
        item: t('Bưu thiếp của Na', "Na's postcard"),
        why: t(
            'Kể cho bạn của Na: lúc đó con gà to hơn cả căn nhà.',
            "Tell Na's friend how big the hen was: more than a house.",
        ),
        meaning: 'Con gà to hơn cả căn nhà.',
        end: '.',
        pieces: ['the hen', 'more big', 'is', 'a house', 'bigger', 'than'],
        answer: ['the hen', 'is', 'bigger', 'than', 'a house'],
        page: 0,
        reason: t(
            'Big ngắn nên thêm -er, rồi tới than.',
            'Big is a short word: bigger, then than.',
        ),
        slips: [
            slip(
                /more big/,
                real(
                    t(
                        'Big là từ ngắn, chỉ cần thêm -er: bigger. Không có more big.',
                        'Big is a short word, so it is bigger, not more big.',
                    ),
                ),
            ),
            slip(/^A house is bigger than the hen\.$/, {
                lines: [na('Wrong way, Bu!', 'Ngược rồi, Bu ơi!')],
                reason: t(
                    'Câu này nói căn nhà to hơn. Món to hơn phải đứng trước: the hen.',
                    'This says that the house is bigger. Begin with the hen.',
                ),
            }),
        ],
        other: than(
            t(
                'Câu đủ là: the hen is, rồi bigger than, rồi a house.',
                'Say the hen is + bigger than + a house.',
            ),
        ),
    },
    cardMarket: {
        kind: 'say',
        id: 'cardMarket',
        item: t('Bưu thiếp của Na', "Na's postcard"),
        why: t(
            'Kể cho bạn của Na: chợ này và trường của Na ồn như nhau.',
            "Tell Na's friend that the market and Na's school are equally loud.",
        ),
        meaning: 'Chợ này ồn như trường mình.',
        end: '.',
        pieces: ['this market', 'than', 'as noisy as', 'is', 'my school'],
        answer: ['this market', 'is', 'as noisy as', 'my school'],
        also: [['my school', 'is', 'as noisy as', 'this market']],
        page: 1,
        reason: t(
            'Bằng nhau thì dùng as ... as: as noisy as.',
            'For the same you say as ... as: as noisy as.',
        ),
        slips: [
            slip(
                /than/,
                than(
                    t(
                        'Than đi với từ có -er hoặc more. Ồn như nhau thì chỉ cần as noisy as.',
                        'Than goes with -er or more. For the same, as noisy as is enough.',
                    ),
                ),
            ),
        ],
        other: than(
            t(
                'Câu đủ là: this market is, rồi as noisy as, rồi my school.',
                'Say this market is + as noisy as + my school.',
            ),
        ),
    },
    cardWorld: {
        kind: 'say',
        id: 'cardWorld',
        item: t('Bưu thiếp của Na', "Na's postcard"),
        why: t(
            'Kể cho bạn của Na: cả thế giới không có nơi nào lạ bằng.',
            "Tell Na's friend that no place in the world is so strange.",
        ),
        meaning: 'Đây là nơi lạ nhất thế giới.',
        end: '.',
        pieces: ['the strangest', 'in the world', "it's", 'stranger', 'place'],
        answer: ["it's", 'the strangest', 'place', 'in the world'],
        page: 2,
        reason: t(
            'Nhất trong tất cả thì dùng the ...-est: the strangest.',
            'For number one of them all you say the strangest.',
        ),
        slips: [
            slip(
                /stranger/,
                than(
                    t(
                        'Stranger là lạ hơn, phải so với một nơi khác. Nhất thế giới là the strangest.',
                        'Stranger compares two. Number one in the world is the strangest.',
                    ),
                ),
            ),
        ],
        other: {
            lines: [
                na(
                    "I can't read this. Begin with it's.",
                    "Mình đọc không hiểu. Bắt đầu bằng it's nhé.",
                ),
            ],
            reason: t(
                "Câu đủ là: it's, rồi the strangest place, rồi in the world.",
                "Say it's + the strangest place + in the world.",
            ),
        },
    },
} as const satisfies Record<string, Say>;
export const ALL: readonly Say[] = Object.values(tasks);
export const CARDS = [tasks.cardHen, tasks.cardMarket, tasks.cardWorld];

/** Three turnings of the chase. Na calls, only in English, until you are through. */
export type Turning = {
    call: Line;
    right: string;
    took: string;
    reason: Text;
    wrong: Readonly<Record<string, { said: string; reason: Text }>>;
};
export const turnings = {
    path: {
        call: na(
            "Take the narrowest path! She can't follow us there.",
            'Đi lối hẹp nhất! Nó không theo được đâu.',
        ),
        right: 'narrow',
        took: 'the narrowest path',
        reason: t(
            'The narrowest là hẹp nhất trong ba lối. Con gà kẹt lại rồi.',
            'The narrowest of the three. The hen is stuck.',
        ),
        wrong: {
            wide: {
                said: 'the widest path',
                reason: t(
                    'Lối này rộng nhất, gà chui vào được. The narrowest là lối hẹp nhất.',
                    'This is the widest one, and she fits in. Take the narrowest.',
                ),
            },
            wider: {
                said: 'a wider path',
                reason: t(
                    'Lối này vẫn rộng hơn lối giữa, gà chui vào được. The narrowest là lối hẹp nhất.',
                    'This one is wider than the one in the middle. Take the narrowest.',
                ),
            },
        },
    },
    teapot: {
        call: na(
            'Hide in the cheapest teapot! The others have no lid.',
            'Trốn vào cái ấm rẻ nhất! Mấy cái kia không có nắp.',
        ),
        right: 'pot15',
        took: 'the cheapest teapot: 15 coins',
        reason: t(
            'The cheapest là rẻ nhất: 15 xu ít hơn 25 và 40 xu. Nó lại có nắp.',
            '15 coins is less than 25 and 40, so it is the cheapest.',
        ),
        wrong: {
            pot40: {
                said: 'the teapot for 40 coins',
                reason: t(
                    '40 xu là đắt nhất, lại không có nắp. The cheapest là cái rẻ nhất.',
                    '40 coins is the most expensive one, and it has no lid.',
                ),
            },
            pot25: {
                said: 'the teapot for 25 coins',
                reason: t(
                    '25 xu vẫn đắt hơn 15 xu, lại không có nắp. The cheapest là cái rẻ nhất.',
                    '25 coins is more than 15, and it has no lid.',
                ),
            },
        },
    },
    stairs: {
        call: na(
            'The red stairs are longer than the blue ones. Take the shorter way!',
            'Cầu thang đỏ dài hơn cầu thang xanh. Đi lối ngắn hơn!',
        ),
        right: 'blue',
        took: 'the blue stairs',
        reason: t(
            'Đỏ dài hơn xanh, nên lối ngắn hơn là cầu thang xanh.',
            'The red ones are longer, so the blue ones are the shorter way.',
        ),
        wrong: {
            red: {
                said: 'the red stairs',
                reason: t(
                    'The red stairs are longer: cầu thang đỏ dài hơn, gà đuổi kịp mất. The shorter way là cầu thang xanh.',
                    'The red stairs are longer, so she catches you. Take the blue ones.',
                ),
            },
        },
    },
} as const satisfies Record<string, Turning>;
export type TurningId = keyof typeof turnings;

export const hints = {
    run: bu('Hold Shift and run!', 'Giữ Shift để chạy cho nhanh!'),
    spoon: bu(
        'The spoon is nearly long enough.',
        'Cái thìa chỉ thiếu một chút. Lại gần nó xem sao.',
    ),
};

export const grammar: readonly { title: Text; note: Text }[] = [
    {
        title: t('Hơn', 'More'),
        note: {
            en: 'longer than · smaller than · more dangerous than',
            vi: 'Từ ngắn thêm -er, từ dài dùng more, rồi tới than và món đem ra so. good thành better, bad thành worse.',
        },
    },
    {
        title: t('Bằng', 'The same'),
        note: {
            en: 'as high as the table · as tall as before',
            vi: 'as ... as: hai bên bằng nhau. Ở giữa để nguyên từ gốc, không thêm -er.',
        },
    },
    {
        title: t('Nhất', 'Number one'),
        note: {
            en: 'the narrowest · the cheapest · the most expensive',
            vi: 'Từ ngắn: the ...-est. Từ dài: the most .... good thành the best, bad thành the worst.',
        },
    },
];
export const tip = t(
    'Đũa nhỏ thì yếu: phải so món này với món kia, như longer than, as high as. Gà đuổi thì giữ Shift để chạy.',
    'A small wand is weak: compare two things, with longer than or as high as. Hold Shift to run.',
);
export const outcome = {
    title: t('Trở lại cỡ cũ rồi!', 'The right size again!'),
    known: [
        t(
            'Người đàn ông cầm cây gậy là chú Long, thợ may của tiệm này.',
            'The man with the stick is Mr. Long, the tailor.',
        ),
        t(
            'Chú nói cây đũa chỉ mệt, nhưng nó có vết nứt và vừa gãy đôi.',
            'He said the wand was only tired, but it has just broken in two.',
        ),
    ],
    open: t(
        'Sao chú Long lại dùng cây đũa? Và sao mái chợ đang thấp xuống?',
        'Why did Mr. Long use the wand? And why is the roof coming down?',
    ),
    next: t(
        'Làm bài học 3, rồi sang màn 4 đưa mọi người ra khỏi chợ.',
        'Do lesson 3. In chapter 4 you bring everybody out.',
    ),
};
