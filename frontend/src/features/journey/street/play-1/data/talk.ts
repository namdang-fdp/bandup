/** What is written and said in chapter 1. The sentences are those of lessons 1 and 2 of the old map. */
import { levels } from '../../../data/levels';
import type { Line, Task, Text } from '../../../data/types';
import type { Question } from '../../logic/sentence';

const [message, order] = levels('nam');
function task<T extends Task['type']>(id: string, type: T) {
    const found = [...message.tasks, ...order.tasks].find(
        (each) => each.id === id,
    );
    if (found?.type !== type) throw new Error(`No ${type} ${id}`);
    return found as Extract<Task, { type: T }>;
}
const line = (who: Line['who'], en: string, vi: string): Line => ({
    who,
    en,
    vi,
});
const bu = (en: string, vi: string) => line('bu', en, vi);
/** The shop only writes. */
const shop = (en: string, vi: string) => line('shop', en, vi);

export type ChatId =
    'contact' | 'cutOff' | 'signal' | 'hangUp' | 'image' | 'clear' | 'callBack';
export type PhotoId = 'parcel' | 'ground' | 'theatre';
export type OrderId = 'request' | 'strange' | 'report';
export type StepId = ChatId | PhotoId | OrderId;

export type Step = Question<StepId> & {
    /** Who writes this sentence. What the shop wrote arrives with a hole in it. */
    from: 'bu' | 'shop';
};

const again = {
    line: shop(
        "Sorry, I don't understand. Can you write that again?",
        'Xin lỗi, tôi không hiểu. Bạn viết lại được không?',
    ),
};
const SHOP: Text = { en: 'to the parcel shop', vi: 'gửi tiệm' };
const BROKEN: Text = { en: 'from the parcel shop', vi: 'tiệm gửi' };
const broken: Text = {
    en: 'The storm ate a word. Write it back to the shop.',
    vi: 'Bão nuốt mất một chữ. Chép lại cho tiệm.',
};

/** From `The ___ is weak.` to what comes before and after the gap. A full stop belongs to the piece. */
function chat(
    id: ChatId,
    n: number,
    from: Step['from'],
    why: Text,
    reply?: Line,
    wrong: Step['wrong'] = [],
): Step {
    const { prompt, options, answer, reply: known } = task(`1-${n}`, 'choice');
    const [start, after] = prompt.en.split(/\s*___/);
    const [, stop = '', rest = ''] = /^([.?]?)\s*(.*)$/.exec(after)!;
    const pieces = options.map((piece) => (rest ? piece + stop : piece));
    return {
        id,
        from,
        item: from === 'bu' ? SHOP : BROKEN,
        why,
        meaning: prompt.vi,
        start,
        rest: rest || undefined,
        end: prompt.en.endsWith('?') ? undefined : '.',
        pieces,
        answer: [pieces[answer]],
        // What the shop has written itself needs no answer.
        reply:
            reply ??
            known?.[0] ??
            shop(prompt.en.replace('___', options[answer]), prompt.vi),
        wrong: [...wrong, again],
        page: 0,
    };
}

const back = task('1-7', 'choice');
/** The old map has two gaps here; on the bar they are one piece. */
const callBack: Step = {
    id: 'callBack',
    from: 'shop',
    item: BROKEN,
    why: broken,
    meaning: back.prompt.vi,
    start: "I'll",
    rest: 'in ten minutes.',
    end: '.',
    pieces: back.options.map((option) => option.replace('…', 'you')),
    answer: [back.options[back.answer].replace('…', 'you')],
    reply: back.reply![0],
    wrong: [again],
    page: 0,
};

const PHOTO: Text = { en: 'the photo of 8:05', vi: 'ảnh lúc 8:05' };
function seen(
    id: PhotoId,
    n: number,
    start: string,
    rest: string,
    pieces: readonly string[],
    right: number,
    wrong: readonly (readonly [piece: string, en: string, vi: string])[],
): Step {
    const { spots } = task('1-photo', 'spot');
    return {
        id,
        from: 'bu',
        item: PHOTO,
        why: {
            en: 'Tell the shop what the photo shows.',
            vi: 'Kể cho tiệm nghe ảnh cho thấy gì.',
        },
        meaning: spots[n].label.vi,
        start,
        rest,
        end: '.',
        pieces,
        answer: [pieces[right]],
        reply: shop('Yes, we can see that too.', 'Đúng, chúng tôi cũng thấy.'),
        wrong: wrong.map(([piece, en, vi]) => ({ piece, line: shop(en, vi) })),
        page: 1,
    };
}

const { desk } = order;
if (desk?.type !== 'paper') throw new Error('Lesson 2 has no order');
export const ORDER = { title: desk.title, rows: desk.rows };
const [ITEM, WEIGHT, AT_SHOP, REQUEST] = ORDER.rows;
const formal = task('2-4', 'choice');

function row(
    id: OrderId,
    from: string,
    asks: Text,
    answer: string,
    reply: Line,
    wrong: Record<string, readonly [en: string, vi: string]>,
): Step {
    return {
        id,
        from: 'bu',
        item: asks,
        why: asks,
        meaning: '',
        end: '.',
        pieces: ORDER.rows,
        answer: [answer],
        reply,
        wrong: Object.entries(wrong).map(([piece, [en, vi]]) => ({
            piece,
            line: shop(en, vi),
        })),
        page: 2,
    };
}

export const steps: readonly Step[] = [
    chat(
        'contact',
        1,
        'bu',
        {
            en: 'The app says it is here. It is not. Ask the shop.',
            vi: 'App báo đã giao mà chẳng thấy đâu. Hỏi tiệm.',
        },
        undefined,
        [
            {
                piece: 'whisper',
                line: shop(
                    "Whisper? I can't hear you at all!",
                    'Thì thầm? Tôi có nghe được gì đâu!',
                ),
            },
            {
                piece: 'pause',
                line: shop(
                    'Pause what? Your order?',
                    'Tạm dừng cái gì? Đơn hàng của bạn à?',
                ),
            },
        ],
    ),
    chat(
        'cutOff',
        2,
        'bu',
        {
            en: 'Tell them about your phone call just now.',
            vi: 'Kể cho tiệm nghe cuộc gọi vừa rồi.',
        },
        shop(
            'Was that you? We only heard "MY PARC".',
            'Bạn đó hả? Chúng tôi chỉ nghe được "GÓI HÀ".',
        ),
    ),
    chat(
        'signal',
        3,
        'bu',
        {
            en: 'Why are your messages so slow? Tell them.',
            vi: 'Sao tin nhắn chậm thế? Giải thích cho tiệm.',
        },
        shop(
            'Oh no. Then write quickly, bef',
            'Ôi không. Vậy nhắn nhanh lên, trư',
        ),
        [
            {
                piece: 'image',
                line: shop(
                    "Which image? I haven't sent one yet.",
                    'Hình nào? Tôi đã gửi hình nào đâu.',
                ),
            },
        ],
    ),
    chat('hangUp', 4, 'shop', broken),
    chat('image', 5, 'shop', broken),
    chat(
        'clear',
        6,
        'bu',
        {
            en: 'What is that in the photo? Ask for another one.',
            vi: 'Ảnh chụp cái gì thế này? Xin tấm khác.',
        },
        shop("Isn't it? One moment, please.", 'Vậy à? Bạn chờ một chút nhé.'),
    ),
    callBack,
    seen('parcel', 0, 'The parcel', 'at the door.', ['is', 'has', 'was'], 2, [
        [
            'is',
            'It is? Great! So you have it now!',
            'Đang ở đó à? Tốt quá! Vậy là bạn có nó rồi!',
        ],
        [
            'has',
            'The parcel has what? A door?',
            'Gói hàng có cái gì cơ? Một cái cửa à?',
        ],
    ]),
    seen(
        'ground',
        1,
        'The ground was',
        'wet.',
        ['yet', 'already', 'never'],
        1,
        [
            [
                'yet',
                'Yet? Is it wet or not?',
                'Chưa gì cơ? Rốt cuộc ướt hay không?',
            ],
            [
                'never',
                'Never? In this storm?',
                'Không bao giờ á? Giữa cơn bão này?',
            ],
        ],
    ),
    seen(
        'theatre',
        2,
        'The lights',
        'on in the old theatre.',
        ['was', 'were', 'are'],
        1,
        [
            [
                'was',
                'Was? Just one light, or a lot of them?',
                'Một cái đèn thôi, hay nhiều đèn?',
            ],
            [
                'are',
                "Are on now? I can't see that. I only have the photo.",
                'Đang sáng bây giờ á? Tôi không thấy được. Tôi chỉ có tấm ảnh.',
            ],
        ],
    ),
    row(
        'request',
        '2-1',
        task('2-1', 'choice').prompt,
        REQUEST,
        bu("I didn't hear a bell.", 'Mình có nghe tiếng chuông nào đâu.'),
        {
            [ITEM]: [
                'Yes, you ordered a hat. But what did you ask us to do?',
                'Đúng, bạn đặt một cái mũ. Nhưng bạn dặn chúng tôi làm gì?',
            ],
            [WEIGHT]: [
                'You asked us to weigh 200 grams?',
                'Bạn dặn chúng tôi nặng 200 gram à?',
            ],
            [AT_SHOP]: [
                'We wrote that, not you.',
                'Dòng đó chúng tôi ghi, không phải bạn.',
            ],
        },
    ),
    row(
        'strange',
        '2-2',
        { en: 'Which detail is strange?', vi: 'Chi tiết nào lạ?' },
        AT_SHOP,
        task('2-2', 'row').reply![0],
        {
            [ITEM]: [
                'A rabbit can wear a hat. Nothing strange about that.',
                'Thỏ đội mũ thì có gì lạ đâu.',
            ],
            [WEIGHT]: [
                '200 grams is normal for a hat.',
                'Mũ nặng 200 gram là bình thường.',
            ],
            [REQUEST]: ['Everybody asks for that.', 'Ai mà chẳng dặn vậy.'],
        },
    ),
    {
        id: 'report',
        from: 'bu',
        item: { en: 'Report it to the shop.', vi: 'Báo mất hàng cho tiệm.' },
        why: { en: 'Report it to the shop.', vi: 'Báo mất hàng cho tiệm.' },
        meaning: 'Tôi muốn báo mất một gói hàng.',
        end: '.',
        pieces: formal.options,
        answer: [formal.options[formal.answer]],
        reply: shop(
            'Thank you for your report. We will look into it.',
            'Cảm ơn bạn đã báo. Chúng tôi sẽ kiểm tra.',
        ),
        wrong: [
            {
                line: shop(
                    'Haha, good one! Is this a real report?',
                    'Haha, vui ghê! Bạn báo thật đấy à?',
                ),
            },
        ],
        page: 2,
    },
];
export const stepOf = (id: StepId) => steps.find((step) => step.id === id)!;

/** What the shop writes besides the answers. */
export const notes = {
    photo: shop(
        'The driver stood across the street, in front of the blue bin. He held the phone low.',
        'Tài xế đứng bên kia đường, trước thùng rác xanh dương. Anh ấy cầm điện thoại thấp.',
    ),
    order: order.intro[0],
} as const;

export const tip: Text = {
    en: "Bu's phone is at the top right. You can only send messages while you stand in the ring with a signal.",
    vi: 'Điện thoại của Bu ở góc trên bên phải. Chỉ nhắn được khi đứng trong vòng tròn có sóng.',
};

export type Guide = 'auntie' | 'uncle' | 'vendor';
export const said = {
    start: bu(
        'No signal! The storm is too strong.',
        'Mất sóng rồi! Bão mạnh quá.',
    ),
    /** The first time lightning takes the signal away, and at your own door. */
    struck: bu(
        'The lightning took the signal! I have to find it again.',
        'Sét đánh mất sóng rồi! Mình phải tìm lại thôi.',
    ),
    left: bu(
        'I left the ring, so we were cut off!',
        'Mình bước ra khỏi vòng nên bị ngắt rồi!',
    ),
    empty: bu(
        'The signal ran out! It will come back near here.',
        'Hết sóng rồi! Nó sẽ hiện lại gần đây thôi.',
    ),
    /** Where the signal is now. To understand it is the game. */
    calls: {
        auntie: line(
            'auntie',
            'Try next to the drinks machine, not under the lantern!',
            'Thử cạnh máy bán nước ấy, đừng đứng dưới đèn lồng!',
        ),
        uncle: line(
            'uncle',
            'Stand on the boxes behind the red scooter!',
            'Đứng lên mấy cái thùng sau xe máy đỏ ấy!',
        ),
        vendor: line(
            'vendor',
            'Come in from the rain! Stand between the two stools.',
            'Vào đây trú mưa! Đứng giữa hai cái ghế ấy.',
        ),
    } satisfies Record<Guide, Line>,
    /** You went to the wrong place. */
    scolds: {
        auntie: line(
            'auntie',
            'Not the lantern, dear! The drinks machine!',
            'Không phải đèn lồng, cưng ơi! Máy bán nước cơ!',
        ),
        uncle: line(
            'uncle',
            'Does that look red to you?',
            'Cháu nhìn cái đó ra màu đỏ hả?',
        ),
        vendor: line(
            'vendor',
            "Don't block my customers! Between the stools!",
            'Đừng chắn khách của chị! Giữa hai cái ghế cơ!',
        ),
    } satisfies Record<Guide, Line>,
    bin: bu(
        "Nothing fits. Maybe it's the wrong bin.",
        'Chẳng khớp gì cả. Chắc nhầm thùng rác rồi.',
    ),
    lights: message.hook[0],
    heavy: order.hook[0],
} as const;

/** Bu thinks aloud when nothing happens for a while. Only to be read. */
export const nudges = {
    beeps: bu(
        'The beeps get faster when I come near.',
        'Càng tới gần thì bíp càng nhanh.',
    ),
    photo: bu(
        'Where did the driver stand? The message says it.',
        'Tài xế đứng ở đâu nhỉ? Trong tin nhắn có ghi.',
    ),
    door: bu(
        'Maybe there is a signal at my door.',
        'Có khi trước cửa nhà mình có sóng.',
    ),
} as const;

/** The pages of the notebook. */
export const grammar: readonly { title: Text; note: Text }[] = [
    {
        title: { en: 'On the phone', vi: 'Gọi điện, nhắn tin' },
        note: {
            en: 'We were cut off. Call me back!',
            vi: 'contact: liên hệ · signal: sóng · cut off: bị ngắt giữa chừng · hang up: cúp máy · call back: gọi lại.',
        },
    },
    {
        title: { en: 'What an old photo shows', vi: 'Kể lại điều trong ảnh' },
        note: {
            en: 'The door was open. The windows were dark already.',
            vi: 'Chuyện lúc đó thì dùng was (một) hoặc were (nhiều). already: đã, rồi.',
        },
    },
    {
        title: { en: 'Formal and informal', vi: 'Trang trọng và thân mật' },
        note: {
            en: 'I would like to ask a question. / Hey, got a minute?',
            vi: 'Viết cho tiệm hay cơ quan: I would like to… Nhắn cho bạn: Hey…',
        },
    },
];
