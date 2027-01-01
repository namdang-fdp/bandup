/** Chapter 3, word for word from the script. */
import type { Line, Text } from '../../../../data/types';
import type { Ask, Pick, Slip } from '../../place/logic/ask';

export const said = {
    back: {
        who: 'bu',
        en: "Why does the train always stop at 5:40? I'll start at the end and go back.",
        vi: 'Sao tàu luôn dừng lúc 5:40? Mình sẽ bắt đầu từ cuối rồi đi ngược lại.',
    },
    looking: {
        who: 'an',
        en: "I didn't want to stop the train. I was looking for Pebble!",
        vi: 'Mình đâu muốn dừng tàu. Mình đang tìm Pebble mà!',
    },
    foot: {
        who: 'vy',
        en: 'I was walking carefully. Then my foot hit something.',
        vi: 'Chị đang đi cẩn thận. Rồi chân chị đụng phải cái gì đó.',
    },
    first: {
        who: 'bu',
        en: "So the first thing wasn't the soup. It was the clock!",
        vi: 'Vậy chuyện đầu tiên không phải nồi súp. Là cái đồng hồ!',
    },
    screw: {
        who: 'bu',
        en: 'Got it! One small screw.',
        vi: 'Nhặt được rồi! Một con ốc nhỏ.',
    },
    soup: {
        who: 'vy',
        en: 'Soup for everybody!',
        vi: 'Súp cho cả tàu đây!',
    },
    eaten: {
        who: 'an',
        en: 'Pebble has never eaten soup before. He loves it!',
        vi: 'Pebble chưa ăn súp bao giờ. Nó thích lắm!',
    },
    did: {
        who: 'bu',
        en: '5:39... 5:40... 5:41! We did it!',
        vi: '5:39... 5:40... 5:41! Làm được rồi!',
    },
    sand: {
        who: 'bu',
        en: 'Why is the sand moving up?',
        vi: 'Sao cát lại chạy ngược lên?',
    },
    welcome: {
        who: 'quang',
        en: "Good afternoon. Welcome to the five o'clock train.",
        vi: 'Chào buổi chiều. Chào mừng lên chuyến tàu năm giờ.',
    },
    again: {
        who: 'bu',
        en: "I've fixed everything, but it's five o'clock again!",
        vi: 'Mình sửa hết rồi mà lại là năm giờ!',
    },
    backwards: {
        who: 'bu',
        en: "No, that's backwards.",
        vi: 'Không, thế thì ngược rồi.',
    },
    earlier: {
        who: 'bu',
        en: 'That happened earlier. Before the other thing.',
        vi: 'Chuyện đó xảy ra sớm hơn. Trước chuyện kia.',
    },
} as const satisfies Record<string, Line>;

/** Everything that happened, from the last thing to the first. */
export type Moment =
    'stop' | 'pull' | 'lost' | 'box' | 'drop' | 'slip' | 'open';
export const moments: Record<Moment, Text> = {
    stop: { en: 'The train stops', vi: 'Tàu dừng lại' },
    pull: { en: 'An pulls the handle', vi: 'An kéo tay cầm đỏ' },
    lost: { en: 'Pebble disappears', vi: 'Pebble biến mất' },
    box: { en: 'The box falls over', vi: 'Hộp của Pebble đổ' },
    drop: { en: 'Ms. Vy drops the soup', vi: 'Chị Vy làm rơi súp' },
    slip: { en: 'Ms. Vy slips', vi: 'Chị Vy trượt chân' },
    open: { en: 'Somebody opens the clock', vi: 'Có người mở đồng hồ' },
};
export type Link = {
    id: string;
    /** What you already know, and what was before it. */
    effect: Moment;
    cause: Moment;
    /** To read. */
    title: Text;
    paper: string;
    meaning: string;
    ask: Ask;
    /** Somebody else has something to say about it. */
    after?: Line;
    /** What it means, and where it leads. */
    next: Text;
};

const mixed: Slip = {
    line: { who: 'bu', en: said.backwards.en, vi: said.backwards.vi },
    note: {
        en: 'What you see + because + who + had + past participle.',
        vi: 'Nói kết quả trước, rồi “because”, rồi tới ai + had + V3.',
    },
};
/** The cause and the effect the wrong way round, and the wrong time. */
const slips = (
    backwards: readonly (readonly string[])[],
    tense: readonly (readonly string[])[],
    why: Text,
): Slip[] => [
    { pieces: backwards, line: said.backwards, note: why },
    {
        pieces: tense,
        line: said.earlier,
        note: {
            en: 'It was before another thing in the past: had + past participle.',
            vi: 'Chuyện này xảy ra trước một chuyện khác trong quá khứ, nên dùng “had” + V3.',
        },
    },
    mixed,
];
const because = (effect: string, cause: string): Text => ({
    en: `First ${cause}, then ${effect}. The earlier one takes “had”.`,
    vi: '',
});
const link = (own: Link) => own;

export const LINKS: readonly Link[] = [
    link({
        id: 'handle',
        effect: 'stop',
        cause: 'pull',
        title: { en: 'A note from An', vi: 'Giấy An viết' },
        paper: "I'm sorry. I pulled the red handle. I had to stop the train and find Pebble.",
        meaning:
            'Mình xin lỗi. Mình đã kéo cái tay cầm đỏ. Mình phải dừng tàu để tìm Pebble.',
        ask: {
            id: 'handle',
            item: { en: 'The train stopped', vi: 'Tàu dừng lại' },
            why: {
                en: 'Why did it stop? Say what happened just before.',
                vi: 'Vì sao tàu dừng? Nói xem ngay trước đó đã xảy ra chuyện gì.',
            },
            meaning: 'Tàu dừng vì An đã kéo cái tay cầm đỏ.',
            end: '.',
            pieces: [
                'had pulled the red handle',
                'because',
                'the train stopped',
                'An',
                'has pulled the red handle',
            ],
            answer: [
                'the train stopped',
                'because',
                'An',
                'had pulled the red handle',
            ],
            also: [
                [
                    'because',
                    'An',
                    'had pulled the red handle',
                    'the train stopped',
                ],
            ],
            replies: [],
            because: {
                ...because('the train stopped', 'An pulled the handle'),
                vi: 'An kéo trước, tàu dừng sau. Việc xảy ra trước dùng “had pulled”.',
            },
            slips: slips(
                [
                    [
                        'An',
                        'had pulled the red handle',
                        'because',
                        'the train stopped',
                    ],
                    [
                        'because',
                        'the train stopped',
                        'An',
                        'had pulled the red handle',
                    ],
                    [
                        'An',
                        'has pulled the red handle',
                        'because',
                        'the train stopped',
                    ],
                ],
                [
                    [
                        'the train stopped',
                        'because',
                        'An',
                        'has pulled the red handle',
                    ],
                    [
                        'because',
                        'An',
                        'has pulled the red handle',
                        'the train stopped',
                    ],
                ],
                {
                    en: 'After “because” comes the cause. The train did not make An pull.',
                    vi: 'Sau “because” là nguyên nhân. Câu này lại thành: An kéo phanh vì tàu dừng.',
                },
            ),
            page: 0,
        },
        after: said.looking,
        next: {
            en: 'An pulled it. But why? His diary lies on his seat in carriage two.',
            vi: 'An đã kéo phanh. Nhưng vì sao? Nhật ký của An ở ghế toa hai, ta tới đó.',
        },
    }),
    link({
        id: 'turtle',
        effect: 'pull',
        cause: 'lost',
        title: { en: "An's diary", vi: 'Nhật ký của An' },
        paper: "5:25. Pebble's box was on its side, and it was empty. There was soup everywhere.",
        meaning:
            '5:25. Hộp của Pebble đổ nghiêng, và trống không. Súp ở khắp nơi.',
        ask: {
            id: 'turtle',
            item: { en: 'An pulled the handle', vi: 'An kéo tay cầm' },
            why: {
                en: 'Why did he pull it? The box was empty.',
                vi: 'Vì sao An kéo? Cái hộp lúc đó trống không.',
            },
            meaning: 'An kéo nó vì con rùa đã biến mất.',
            end: '.',
            pieces: [
                'had disappeared',
                'An pulled it',
                'his turtle',
                'because',
                'has disappeared',
            ],
            answer: [
                'An pulled it',
                'because',
                'his turtle',
                'had disappeared',
            ],
            also: [
                ['because', 'his turtle', 'had disappeared', 'An pulled it'],
            ],
            replies: [],
            because: {
                ...because('An pulled it', 'the turtle disappeared'),
                vi: 'Rùa biến mất trước, An kéo phanh sau, nên rùa “had disappeared”.',
            },
            slips: slips(
                [
                    [
                        'his turtle',
                        'had disappeared',
                        'because',
                        'An pulled it',
                    ],
                    [
                        'because',
                        'An pulled it',
                        'his turtle',
                        'had disappeared',
                    ],
                    [
                        'his turtle',
                        'has disappeared',
                        'because',
                        'An pulled it',
                    ],
                ],
                [
                    [
                        'An pulled it',
                        'because',
                        'his turtle',
                        'has disappeared',
                    ],
                    [
                        'because',
                        'his turtle',
                        'has disappeared',
                        'An pulled it',
                    ],
                ],
                {
                    en: 'After “because” comes the cause: the turtle was gone first.',
                    vi: 'Sau “because” là nguyên nhân. Rùa mất trước rồi An mới kéo phanh.',
                },
            ),
            page: 0,
        },
        next: {
            en: 'The box had fallen over, so Pebble walked away. Who knows why? There is a sign of Ms. Vy on table two.',
            vi: 'Hộp đổ nên Pebble bò mất. Sao hộp đổ? Súp từ toa ăn chảy tới. Ở bàn số hai có giấy của chị Vy.',
        },
    }),
    link({
        id: 'soup',
        effect: 'box',
        cause: 'drop',
        title: { en: 'A sign from Ms. Vy', vi: 'Giấy của chị Vy' },
        paper: 'No soup tonight. I dropped the pot in the tunnel, and the soup ran into carriage two.',
        meaning:
            'Tối nay không có súp. Tôi làm rơi nồi trong hầm, và súp chảy sang toa hai.',
        ask: {
            id: 'soup',
            item: { en: 'The box fell over', vi: 'Cái hộp đổ' },
            why: {
                en: 'Why did the box fall over? The soup came from here.',
                vi: 'Vì sao hộp đổ? Súp chảy từ đây sang. Nói xem chị Vy đã làm gì.',
            },
            meaning: 'Cái hộp đổ vì chị Vy đã làm rơi súp.',
            end: '.',
            pieces: [
                'because',
                'had dropped the soup',
                'the box fell over',
                'is dropping the soup',
                'Ms. Vy',
            ],
            answer: [
                'the box fell over',
                'because',
                'Ms. Vy',
                'had dropped the soup',
            ],
            also: [
                [
                    'because',
                    'Ms. Vy',
                    'had dropped the soup',
                    'the box fell over',
                ],
            ],
            replies: [],
            because: {
                ...because('the box fell over', 'Ms. Vy dropped the soup'),
                vi: 'Súp rơi trước, hộp đổ sau. Việc xảy ra trước dùng “had dropped”.',
            },
            slips: slips(
                [
                    [
                        'Ms. Vy',
                        'had dropped the soup',
                        'because',
                        'the box fell over',
                    ],
                    [
                        'because',
                        'the box fell over',
                        'Ms. Vy',
                        'had dropped the soup',
                    ],
                    [
                        'Ms. Vy',
                        'is dropping the soup',
                        'because',
                        'the box fell over',
                    ],
                ],
                [
                    [
                        'the box fell over',
                        'because',
                        'Ms. Vy',
                        'is dropping the soup',
                    ],
                    [
                        'because',
                        'Ms. Vy',
                        'is dropping the soup',
                        'the box fell over',
                    ],
                ],
                {
                    en: 'After “because” comes the cause. The box is in carriage two: it did not make her drop the soup.',
                    vi: 'Sau “because” là nguyên nhân. Hộp ở tận toa hai, đâu làm chị Vy rơi súp được.',
                },
            ),
            page: 0,
        },
        next: {
            en: 'Ms. Vy is careful. Why did she drop the pot? Khoa lost a photo under the last table.',
            vi: 'Chị Vy cẩn thận lắm mà. Sao lại rơi nồi? Khoa làm rơi một tấm ảnh dưới cái bàn bên kia lối đi.',
        },
    }),
    link({
        id: 'slip',
        effect: 'drop',
        cause: 'slip',
        title: {
            en: 'On the back of the photo of Khoa',
            vi: 'Sau lưng ảnh của Khoa',
        },
        paper: '5:20. Ms. Vy slipped on something small. It looks like a screw.',
        meaning: '5:20. Chị Vy trượt phải một vật nhỏ. Trông như con ốc.',
        ask: {
            id: 'slip',
            item: { en: 'She dropped the soup', vi: 'Chị làm rơi súp' },
            why: {
                en: 'Why did she drop it? Khoa saw what was under her foot.',
                vi: 'Vì sao chị làm rơi? Khoa thấy có vật nhỏ dưới chân chị.',
            },
            meaning: 'Chị ấy làm rơi vì đã trượt phải con ốc.',
            end: '.',
            pieces: [
                'she',
                'because',
                'has slipped on a screw',
                'had slipped on a screw',
                'she dropped it',
            ],
            answer: [
                'she dropped it',
                'because',
                'she',
                'had slipped on a screw',
            ],
            also: [
                ['because', 'she', 'had slipped on a screw', 'she dropped it'],
            ],
            replies: [],
            because: {
                ...because('she dropped it', 'she slipped'),
                vi: 'Trượt chân trước, rơi nồi sau. Việc xảy ra trước dùng “had slipped”.',
            },
            slips: slips(
                [
                    [
                        'she',
                        'had slipped on a screw',
                        'because',
                        'she dropped it',
                    ],
                    [
                        'because',
                        'she dropped it',
                        'she',
                        'had slipped on a screw',
                    ],
                    [
                        'she',
                        'has slipped on a screw',
                        'because',
                        'she dropped it',
                    ],
                ],
                [
                    [
                        'she dropped it',
                        'because',
                        'she',
                        'has slipped on a screw',
                    ],
                    [
                        'because',
                        'she',
                        'has slipped on a screw',
                        'she dropped it',
                    ],
                ],
                {
                    en: 'After “because” comes the cause: her foot slipped first.',
                    vi: 'Sau “because” là nguyên nhân. Chị trượt chân trước rồi nồi mới rơi.',
                },
            ),
            page: 0,
        },
        after: said.foot,
        next: {
            en: 'A screw on the floor? It must come from something here. There is a tag on the great clock.',
            vi: 'Con ốc ở đâu ra nhỉ? Trên đồng hồ lớn có treo một tấm thẻ, ta tới đọc thử.',
        },
    }),
    link({
        id: 'clock',
        effect: 'slip',
        cause: 'open',
        title: { en: 'The repair tag', vi: 'Thẻ sửa chữa' },
        paper: 'This clock has one small screw at the front. Take it out to open the glass.',
        meaning:
            'Đồng hồ này có một con ốc nhỏ phía trước. Tháo nó ra để mở mặt kính.',
        ask: {
            id: 'clock',
            item: { en: 'The screw', vi: 'Con ốc' },
            why: {
                en: 'The screw lay on the floor in the tunnel. So what had happened by then?',
                vi: 'Vào hầm thì ốc đã nằm dưới sàn. Vậy trước khi vào hầm đã có chuyện gì?',
            },
            meaning: 'Có người đã mở đồng hồ trước khi vào hầm.',
            end: '.',
            pieces: [
                'the clock',
                'before the tunnel',
                'somebody',
                'had opened',
                'has opened',
            ],
            answer: [
                'somebody',
                'had opened',
                'the clock',
                'before the tunnel',
            ],
            also: [
                ['before the tunnel', 'somebody', 'had opened', 'the clock'],
                ['somebody', 'had opened', 'the clock'],
            ],
            replies: [],
            because: {
                en: 'The clock was open before the tunnel, so: had opened.',
                vi: 'Đồng hồ bị mở trước lúc vào hầm, nên dùng “had opened”.',
            },
            slips: [
                {
                    pieces: [
                        [
                            'somebody',
                            'has opened',
                            'the clock',
                            'before the tunnel',
                        ],
                        [
                            'before the tunnel',
                            'somebody',
                            'has opened',
                            'the clock',
                        ],
                        ['somebody', 'has opened', 'the clock'],
                    ],
                    line: said.earlier,
                    note: {
                        en: 'It was before the tunnel, and the tunnel is in the past too: had opened.',
                        vi: 'Chuyện này trước cả lúc vào hầm, mà vào hầm cũng qua rồi. Dùng “had opened”.',
                    },
                },
                {
                    line: said.backwards,
                    note: {
                        en: 'Who did it comes first: somebody + had opened + the clock.',
                        vi: 'Ai làm đứng trước: somebody + had opened + the clock.',
                    },
                },
            ],
            page: 1,
        },
        after: said.first,
        next: {
            en: 'If nobody slips on the screw, nothing else happens. I must pick it up before 5:20!',
            vi: 'Không ai trượt phải con ốc thì mọi chuyện sau đó cũng không xảy ra. Bu phải nhặt nó trước 5:20!',
        },
    }),
];

/** They stand in the door, and want an answer. */
export const blocks: Record<'vy' | 'khoa', { line: Line; pick: Pick }> = {
    vy: {
        line: {
            who: 'vy',
            en: 'Have you had dinner yet?',
            vi: 'Em ăn tối chưa?',
        },
        pick: {
            id: 'dinner',
            asked: { en: 'To Ms. Vy', vi: 'Trả lời chị Vy' },
            why: {
                en: 'She lets you pass when you have answered.',
                vi: 'Trả lời đúng thì chị tránh đường cho Bu.',
            },
            options: [
                {
                    en: 'Yes, I had it tomorrow.',
                    vi: '',
                    note: {
                        en: '“Had” is the past. Tomorrow has not come yet.',
                        vi: '“had” là chuyện đã qua, còn “tomorrow” là ngày mai. Không đi với nhau được.',
                    },
                },
                {
                    en: 'Not yet!',
                    vi: 'Chưa ạ!',
                    right: true,
                    note: {
                        en: 'She asks with “yet”. Not done: “Not yet!”',
                        vi: 'Chị hỏi “…yet?” (chưa), nên đáp ngắn “Not yet!” là “Chưa ạ!”.',
                    },
                },
            ],
        },
    },
    khoa: {
        line: {
            who: 'khoa',
            en: 'Why are you running?',
            vi: 'Sao bạn chạy thế?',
        },
        pick: {
            id: 'running',
            asked: { en: 'To Khoa', vi: 'Trả lời Khoa' },
            why: {
                en: 'The screw lies on the floor right now.',
                vi: 'Nói với Khoa là con ốc đang nằm dưới sàn.',
            },
            options: [
                {
                    en: 'Somebody has left a screw on the floor!',
                    vi: 'Có người để con ốc dưới sàn!',
                    right: true,
                    note: {
                        en: 'It was left there and is still there: has left.',
                        vi: 'Con ốc bị bỏ lại và giờ vẫn còn đó, nên dùng “has left”.',
                    },
                },
                {
                    en: 'Somebody is leaving a screw tomorrow!',
                    vi: '',
                    note: {
                        en: '“Tomorrow” is too late: the screw is there now.',
                        vi: '“is leaving … tomorrow” là chuyện ngày mai. Con ốc thì đã nằm đó rồi.',
                    },
                },
            ],
        },
    },
};

/** Every link of the chain can still be stopped. */
export type Chance = 'screw' | 'pot' | 'box' | 'pebble' | 'an';
export const CHANCES: readonly Chance[] = [
    'screw',
    'pot',
    'box',
    'pebble',
    'an',
];
export const chances: Record<
    Chance,
    {
        goal: Text;
        word: Text;
        /** Too late: what has happened, and what still helps. */
        missed: Text;
        moment: Moment;
        won: Text;
    }
> = {
    screw: {
        goal: {
            en: 'Pick up the screw in the dining car before 5:20!',
            vi: 'Chạy tới toa ăn nhặt con ốc trước 5:20!',
        },
        word: { en: 'Pick up the screw', vi: 'Nhặt con ốc' },
        missed: {
            en: 'Too late for the screw! Stand under the pot of Ms. Vy and hold it!',
            vi: 'Không kịp nhặt ốc rồi! Mau tới đỡ nồi súp cho chị Vy!',
        },
        moment: 'slip',
        won: {
            en: 'No screw, so nobody slips. Now the soup stays in the pot.',
            vi: 'Không còn ốc dưới sàn thì chị Vy không trượt, súp vẫn nằm trong nồi.',
        },
    },
    pot: {
        goal: {
            en: 'Hold the pot of Ms. Vy at table two!',
            vi: 'Đỡ nồi súp cho chị Vy ở bàn số hai!',
        },
        word: { en: 'Hold the pot', vi: 'Đỡ nồi súp' },
        missed: {
            en: 'The soup runs to carriage two! Take the box of Pebble away before it gets there!',
            vi: 'Súp đổ rồi, đang chảy sang toa hai! Mau nhấc hộp của Pebble đi!',
        },
        moment: 'drop',
        won: {
            en: 'She slipped, but the pot is safe. The box of Pebble stays dry.',
            vi: 'Chị Vy trượt chân nhưng nồi không rơi. Hộp của Pebble vẫn đứng yên.',
        },
    },
    box: {
        goal: {
            en: 'Lift the box of Pebble before the soup gets there!',
            vi: 'Nhấc hộp của Pebble lên trước khi súp chảy tới!',
        },
        word: { en: 'Lift the box', vi: 'Nhấc hộp lên' },
        missed: {
            en: 'The box is over, and Pebble walks away! He is slow. Catch him!',
            vi: 'Hộp đổ, Pebble bò ra rồi! Rùa đi chậm lắm, mau bắt lại!',
        },
        moment: 'box',
        won: {
            en: 'The soup runs under the seat, and Pebble is safe in his box.',
            vi: 'Súp chảy qua gầm ghế, còn Pebble vẫn an toàn trong hộp.',
        },
    },
    pebble: {
        goal: {
            en: 'Catch Pebble in carriage two!',
            vi: 'Bắt Pebble ở toa hai!',
        },
        word: { en: 'Catch Pebble', vi: 'Bắt Pebble' },
        missed: {
            en: 'Pebble is in the first carriage, and An runs to the handle! Bring Pebble to An!',
            vi: 'Pebble bò sang toa đầu, còn An đang đi tới tay phanh! Đem Pebble cho An!',
        },
        moment: 'lost',
        won: {
            en: 'An has his turtle again, so he does not pull the handle.',
            vi: 'An thấy Pebble rồi nên không cần kéo phanh nữa.',
        },
    },
    an: {
        goal: {
            en: 'Bring Pebble to An before he pulls the handle!',
            vi: 'Đem Pebble cho An trước khi An kéo phanh!',
        },
        word: { en: 'Give Pebble to An', vi: 'Đưa Pebble cho An' },
        missed: {
            en: 'The train stops again. Back to the luggage car: now I know the way!',
            vi: 'Tàu lại phanh mất rồi. Quay về toa hành lý chạy lại: giờ Bu biết đường rồi!',
        },
        moment: 'pull',
        won: {
            en: 'An has his turtle again, so he does not pull the handle.',
            vi: 'An thấy Pebble rồi nên không cần kéo phanh nữa.',
        },
    },
};

export const quest: Text = {
    en: 'Why does the train stop?',
    vi: 'Vì sao tàu phanh gấp?',
};
export const tracing = (n: number): Text => ({
    en: `Go back to what happened before · ${n}/5`,
    vi: `Lần ngược: trước đó có chuyện gì? · ${n}/5`,
});
export const waiting: Text = { en: 'Wait for 5:40', vi: 'Chờ 5:40' };
export const read: Text = { en: 'Read', vi: 'Đọc' };
export const thoughts = {
    start: {
        en: 'It is 5:40, and the train has just stopped. I go back from here: every time I ask what was before it. An has left a note at the red handle.',
        vi: 'Bây giờ là 5:40, tàu vừa phanh. Bu lần ngược từ đây: mỗi lần hỏi xem trước đó có chuyện gì. Ở tay phanh đỏ có tờ giấy An để lại.',
    },
    race: {
        en: 'A new round. The screw lies in the dining car. Jump over the trolley, and mind the suitcases!',
        vi: 'Vòng mới. Con ốc nằm ở toa ăn, phía bên trái. Nhảy qua xe đẩy, tránh mấy cái va li trượt!',
    },
} satisfies Record<string, Text>;

export const grammar: readonly { title: Text; note: Text }[] = [
    {
        title: { en: 'Before that: had', vi: 'Trước đó nữa: had + V3' },
        note: {
            en: 'Two things in the past: the earlier one takes had + past participle. The train stopped because An had pulled the red handle. “Had” is the same for everybody.',
            vi: 'Hai việc đều đã qua: việc xảy ra TRƯỚC dùng had + V3. “The train stopped because An had pulled the red handle.” (An kéo trước, tàu dừng sau.) Ai cũng dùng “had”.',
        },
    },
    {
        title: { en: 'Because, before', vi: 'because, before' },
        note: {
            en: 'After “because” comes the cause. It can stand first too; in writing a comma then goes in the middle: Because Ms. Vy had dropped the soup, the box fell over.',
            vi: 'Sau “because” là nguyên nhân. “because” cũng có thể đứng đầu câu; khi viết thì thêm dấu phẩy ở giữa: “Because Ms. Vy had dropped the soup, the box fell over.”',
        },
    },
];
export const tip: Text = {
    en: 'To stop something, find out what had happened before it. And if you come too late for one link of the chain, stop the next one.',
    vi: 'Muốn chặn một chuyện, hãy tìm xem trước đó đã xảy ra gì. Lỡ một mắt xích thì vẫn chặn được mắt xích kế tiếp.',
};
