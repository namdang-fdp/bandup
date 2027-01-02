/** Chapter 1, word for word from the script. */
import type { Line, Text } from '../../../../data/types';
import type { Ask } from '../../place/logic/ask';

export const said = {
    welcome: {
        who: 'quang',
        en: "Good afternoon. Welcome to the five o'clock train.",
        vi: 'Chào buổi chiều. Chào mừng lên chuyến tàu năm giờ.',
    },
    pebble: {
        who: 'an',
        en: 'Do you want to meet my turtle? His name is Pebble.',
        vi: 'Bạn muốn gặp rùa của mình không? Nó tên là Pebble.',
    },
    soup: {
        who: 'vy',
        en: 'Hot soup! Be careful, please.',
        vi: 'Súp nóng đây! Cẩn thận nhé.',
    },
    tunnel: {
        who: 'bu',
        en: "A tunnel! It's so dark. Who's there?",
        vi: 'Đường hầm! Tối quá. Ai đó?',
    },
    hands: {
        who: 'bu',
        en: "The hands of the clock! They've disappeared again!",
        vi: 'Hai cái kim đồng hồ! Chúng lại biến mất!',
    },
    where: {
        who: 'an',
        en: 'Pebble? Pebble! Where are you?',
        vi: 'Pebble ơi? Pebble! Mày đâu rồi?',
    },
    again: {
        who: 'bu',
        en: "It's five o'clock again. And nobody remembers me.",
        vi: 'Lại năm giờ. Mà không ai nhớ mình cả.',
    },
    camera: {
        who: 'khoa',
        en: 'My camera? Sure. But the flash only works three times.',
        vi: 'Máy ảnh của mình á? Được. Nhưng đèn chỉ chớp được ba lần.',
    },
    order: {
        who: 'bu',
        en: 'First the click, then the soup, then the turtle.',
        vi: 'Đầu tiên là tiếng cạch, rồi tới súp, rồi tới con rùa.',
    },
    early: {
        who: 'bu',
        en: 'Oh no, only an empty seat. I was too early.',
        vi: 'Ôi, chỉ có cái ghế trống. Mình chụp sớm quá.',
    },
    glove: {
        who: 'bu',
        en: 'A white glove! Mr. Quang wears white gloves. So does Ms. Vy.',
        vi: 'Găng tay trắng! Chú Quang đeo găng trắng. Chị Vy cũng vậy.',
    },
    hook: {
        who: 'bu',
        en: 'Everybody forgets. But did the person with the glove forget, too?',
        vi: 'Ai cũng quên. Nhưng người đeo găng có quên không?',
    },
} as const satisfies Record<string, Line>;

export type Witness = 'quang' | 'khoa' | 'an' | 'vy';
export const WITNESSES = ['khoa', 'an', 'vy', 'quang'] as const;
/** What they remember, and what the camera has to find. */
export const told = {
    an: {
        who: 'an',
        en: 'I was feeding my turtle when the lights went out. Then something wet ran under my seat.',
        vi: 'Mình đang cho rùa ăn thì đèn tắt. Rồi có gì ướt ướt chảy dưới ghế mình.',
    },
    vy: {
        who: 'vy',
        en: 'Yes! While I was carrying the soup, I heard a click. It came from the clock. Then I slipped.',
        vi: 'Có! Đang bưng súp thì chị nghe tiếng cạch. Nó phát ra từ cái đồng hồ. Rồi chị trượt chân.',
    },
    khoa: {
        who: 'khoa',
        en: 'A small light. Somebody was walking past my seat, towards the dining car.',
        vi: 'Một đốm sáng nhỏ. Có người đang đi ngang ghế mình, về phía toa ăn.',
    },
    quang: {
        who: 'quang',
        en: "I was checking tickets in the first carriage. I didn't see anything.",
        vi: 'Chú đang soát vé ở toa đầu. Chú không thấy gì cả.',
    },
} as const satisfies Record<Witness, Line>;

/** The four questions. */
export const asks: Record<Witness, Ask<Witness>> = {
    an: {
        id: 'an',
        item: { en: 'To An', vi: 'Hỏi An' },
        why: {
            en: 'Ask what An was in the middle of at the moment the lights went out.',
            vi: 'Hỏi xem An đang làm dở việc gì vào đúng lúc đèn tắt.',
        },
        meaning: 'Lúc đèn tắt bạn đang làm gì?',
        pieces: [
            'did',
            'when the lights went out',
            'doing',
            'you',
            'do',
            'what',
            'were',
        ],
        answer: ['what', 'were', 'you', 'doing', 'when the lights went out'],
        also: [['when the lights went out', 'what', 'were', 'you', 'doing']],
        replies: [told.an],
        because: {
            en: 'You ask about something that was going on: were you doing. The lights went out in the middle of it.',
            vi: 'Hỏi việc đang làm dở thì dùng “were you doing”. Đèn tắt là việc xen ngang, nên là “went out”.',
        },
        slips: [
            {
                pieces: [
                    ['what', 'did', 'you', 'do', 'when the lights went out'],
                    ['when the lights went out', 'what', 'did', 'you', 'do'],
                ],
                line: {
                    who: 'an',
                    en: 'I screamed! But before that? Ask me about before that.',
                    vi: 'Mình hét lên! Nhưng trước đó cơ? Hỏi mình về lúc trước đó đi.',
                },
                note: {
                    en: '“Did you do” asks what An did after the lights went out. You want what was going on already.',
                    vi: 'Câu này đúng ngữ pháp, nhưng “did you do” hỏi việc An làm sau khi đèn tắt. Bu cần việc đang làm dở lúc đó.',
                },
            },
            {
                pieces: [['what', 'were', 'you', 'doing']],
                line: {
                    who: 'an',
                    en: 'When? I do a lot of things.',
                    vi: 'Lúc nào cơ? Mình làm nhiều thứ lắm.',
                },
                note: {
                    en: 'It does not say when. Add the moment: when the lights went out.',
                    vi: 'Câu chưa nói là lúc nào. Thêm mốc thời gian “when the lights went out”.',
                },
            },
            {
                line: {
                    who: 'an',
                    en: 'The lights? They went out. I was there!',
                    vi: 'Đèn á? Đèn tắt. Mình có ở đó mà!',
                },
                note: {
                    en: 'Start with “what”, then “were you doing”, and the moment.',
                    vi: 'An chưa hiểu Bu hỏi gì. Thứ tự là: what + were + you + doing, rồi tới mốc thời gian.',
                },
            },
        ],
        page: 1,
    },
    vy: {
        id: 'vy',
        item: { en: 'To Ms. Vy', vi: 'Hỏi chị Vy' },
        why: {
            en: 'Ask if she heard something in the dark.',
            vi: 'Hỏi xem trong tối chị có nghe thấy gì không.',
        },
        meaning: 'Trong tối chị có nghe thấy gì không?',
        pieces: [
            'hear',
            'were',
            'in the dark',
            'you',
            'anything',
            'did',
            'hearing',
        ],
        answer: ['did', 'you', 'hear', 'anything', 'in the dark'],
        also: [
            ['in the dark', 'did', 'you', 'hear', 'anything'],
            ['did', 'you', 'hear', 'anything'],
        ],
        replies: [told.vy],
        because: {
            en: 'To hear a noise takes a moment: did you hear.',
            vi: 'Nghe thấy một tiếng động là việc xảy ra rồi xong ngay, nên hỏi bằng “did you hear”.',
        },
        slips: [
            {
                pieces: [
                    ['were', 'you', 'hearing', 'anything', 'in the dark'],
                    ['in the dark', 'were', 'you', 'hearing', 'anything'],
                    ['were', 'you', 'hearing', 'anything'],
                ],
                line: {
                    who: 'vy',
                    en: 'Hearing? I only have two ears, and a lot of soup.',
                    vi: 'Nghe á? Chị chỉ có hai cái tai với cả đống súp.',
                },
                note: {
                    en: '“Hear” is not something you are in the middle of. Ask: did you hear.',
                    vi: '“Hear” (nghe thấy) hầu như không dùng với -ing. Hỏi “did you hear” mới tự nhiên.',
                },
            },
            {
                line: {
                    who: 'vy',
                    en: "The dark? I don't like it. Ask me again.",
                    vi: 'Bóng tối á? Chị không thích. Hỏi lại đi.',
                },
                note: {
                    en: 'A yes-or-no question about the past: did + you + hear + anything.',
                    vi: 'Câu hỏi có hay không về chuyện đã qua: did + you + hear + anything.',
                },
            },
        ],
        page: 0,
    },
    khoa: {
        id: 'khoa',
        item: { en: 'To Khoa', vi: 'Hỏi Khoa' },
        why: {
            en: 'Khoa slept and then woke up in the tunnel. Ask what did that.',
            vi: 'Khoa đang ngủ thì tỉnh. Hỏi cái gì làm anh tỉnh.',
        },
        meaning: 'Cái gì làm anh tỉnh dậy?',
        pieces: ['you', 'did', 'woke', 'up', 'what', 'wake'],
        answer: ['what', 'woke', 'you', 'up'],
        replies: [told.khoa],
        because: {
            en: '“What” is the one that did it, so there is no “did”: what woke you up.',
            vi: '“What” chính là thứ gây ra chuyện, nên không cần “did”: what + woke + you up.',
        },
        slips: [
            {
                pieces: [['what', 'did', 'you', 'wake', 'up']],
                line: {
                    who: 'khoa',
                    en: "What did I... what? I'm still half asleep.",
                    vi: 'Mình đã... gì cơ? Mình còn ngái ngủ.',
                },
                note: {
                    en: 'That asks whom Khoa woke up. You want to know what woke Khoa.',
                    vi: 'Câu này lại hỏi Khoa đánh thức cái gì. Bu muốn hỏi cái gì đánh thức Khoa, nên “what” đứng ngay trước động từ.',
                },
            },
            {
                line: {
                    who: 'khoa',
                    en: 'Mm? Five more minutes.',
                    vi: 'Ưm? Cho năm phút nữa.',
                },
                note: {
                    en: 'Start with “what”, and go on with what it did: woke you up.',
                    vi: 'Mở đầu bằng “what”, rồi tới việc nó đã làm: woke you up. Chỉ cần bốn mảnh.',
                },
            },
        ],
        page: 2,
    },
    quang: {
        id: 'quang',
        item: { en: 'To Mr. Quang', vi: 'Hỏi chú Quang' },
        why: {
            en: 'Ask where he was standing just then.',
            vi: 'Hỏi xem đúng lúc đó chú đang đứng ở đâu.',
        },
        meaning: 'Lúc đó chú đang đứng ở đâu?',
        pieces: [
            'standing',
            'at that moment',
            'did',
            'where',
            'you',
            'were',
            'stand',
        ],
        answer: ['where', 'were', 'you', 'standing', 'at that moment'],
        also: [
            ['at that moment', 'where', 'were', 'you', 'standing'],
            ['where', 'were', 'you', 'standing'],
        ],
        replies: [told.quang],
        because: {
            en: 'At one moment he was in the middle of standing somewhere: were you standing.',
            vi: 'Ở đúng một thời điểm, việc đứng đang diễn ra, nên dùng “were you standing”.',
        },
        slips: [
            {
                pieces: [
                    ['where', 'did', 'you', 'stand', 'at that moment'],
                    ['at that moment', 'where', 'did', 'you', 'stand'],
                    ['where', 'did', 'you', 'stand'],
                ],
                line: {
                    who: 'quang',
                    en: 'I stand all day, young friend. Which moment?',
                    vi: 'Chú đứng cả ngày, bạn nhỏ ạ. Lúc nào cơ?',
                },
                note: {
                    en: '“Did you stand” is about the whole day. For one moment: were you standing.',
                    vi: '“Did you stand” nghe như hỏi chung cả ngày. Hỏi đúng một khoảnh khắc thì dùng “were you standing”.',
                },
            },
            {
                line: {
                    who: 'quang',
                    en: 'Sorry? I have tickets to check.',
                    vi: 'Gì cơ? Chú còn phải soát vé.',
                },
                note: {
                    en: 'Start with “where”, then “were you standing”.',
                    vi: 'Mở đầu bằng “where”, rồi tới were + you + standing.',
                },
            },
        ],
        page: 1,
    },
};

export const quest: Text = {
    en: 'Who takes the hands of the clock?',
    vi: 'Ai lấy hai cái kim đồng hồ?',
};
export const goals = {
    tour: {
        en: 'Look at the great clock in the dining car',
        vi: 'Tới xem chiếc đồng hồ lớn ở toa ăn',
    },
    dark: {
        en: 'What happens in the tunnel? Listen!',
        vi: 'Xem chuyện gì xảy ra trong hầm. Lắng nghe!',
    },
    after: {
        en: 'The hands are gone. What now?',
        vi: 'Kim mất rồi. Chuyện gì nữa đây?',
    },
    back: { en: 'Time runs back!', vi: 'Thời gian chạy ngược!' },
    borrow: {
        en: "Borrow Khoa's camera",
        vi: 'Mượn máy ảnh của Khoa',
    },
    cord: {
        en: 'Pull the red cord: time goes back to 5:18',
        vi: 'Kéo sợi dây đỏ để quay lại lúc 5:18',
    },
    review: {
        en: 'Look at the three photos again',
        vi: 'Xem lại ba tấm ảnh',
    },
} satisfies Record<string, Text>;
export const asking = (n: number): Text => ({
    en: `Ask everybody about the moment the lights went out · ${n}/4`,
    vi: `Hỏi mọi người lúc đèn tắt · ${n}/4`,
});
export const shooting = (n: number): Text => ({
    en: `Photograph three moments in the dark · ${n}/3`,
    vi: `Chụp ba khoảnh khắc trong bóng tối · ${n}/3`,
});

/** What Bu makes of it: why the next thing helps. */
export const thoughts = {
    clock: {
        en: 'Both hands are here again! But a moment ago they were gone. I stay and watch.',
        vi: 'Lần này đồng hồ có đủ hai kim! Nhưng lúc nãy chúng đã biến mất. Bu đứng đây canh xem sao.',
    },
    heard: {
        en: 'It was too dark to see. But there were three noises: a click, somebody who slipped, and something that fell.',
        vi: 'Tối quá Bu không thấy gì, nhưng nghe được ba tiếng: cạch, tiếng trượt chân, rồi tiếng đổ.',
    },
    ask: {
        en: 'The train has just left the tunnel again. Everybody still knows what happened. I ask them now.',
        vi: 'Tàu lại vừa ra khỏi hầm, mọi người còn nhớ rõ. Bu hỏi ngay xem lúc đèn tắt ai đang làm gì.',
    },
    khoa: {
        en: 'So somebody walked through the dark towards the clock. Who else noticed something?',
        vi: 'Vậy là có người đi trong bóng tối về phía đồng hồ. Còn ai để ý thấy gì nữa không?',
    },
    an: {
        en: 'Something wet under the seat of An: that came last. Where did it come from?',
        vi: 'Có gì ướt chảy dưới ghế An. Nó từ đâu tới nhỉ?',
    },
    vy: {
        en: 'The click came from the clock! So that is where the hands went.',
        vi: 'Tiếng cạch phát ra từ đồng hồ! Chắc lúc đó có người đang lấy kim.',
    },
    quang: {
        en: 'Mr. Quang was far away from the clock. At least he says so.',
        vi: 'Chú Quang nói lúc đó chú ở xa đồng hồ. Bu cứ ghi lại đã.',
    },
    camera: {
        en: 'Now I know where and when. With a flash I can see it, even in the dark. Khoa has a camera!',
        vi: 'Giờ Bu biết chỗ và thứ tự rồi. Có đèn flash thì thấy được cả trong tối. Khoa có máy ảnh!',
    },
    cord: {
        en: 'What I hold stays with me when time runs back. So I take the camera to 5:18, before the tunnel.',
        vi: 'Bu đang cầm gì thì món đó ở lại với Bu. Bu sẽ mang máy ảnh quay về 5:18, trước khi tàu vào hầm.',
    },
    first: {
        en: 'The click comes first, and it comes from the clock. I wait next to it and press E right after the click.',
        vi: 'Tiếng cạch tới đầu tiên, từ đồng hồ. Bu đứng cạnh đồng hồ, nghe “cạch” là bấm E ngay.',
    },
} satisfies Record<string, Text>;

export type PhotoId = 'hand' | 'slip' | 'box';
export const PHOTOS = ['hand', 'slip', 'box'] as const;
export const photos: Record<
    PhotoId,
    {
        /** Whose words tell where and when. */
        from: Witness;
        /** What you look for. Not where or when. */
        want: Text;
        /** What can be seen in it. */
        shows: Text;
        next: Text;
    }
> = {
    hand: {
        from: 'vy',
        want: { en: 'What made the click?', vi: 'Cái gì kêu “cạch”?' },
        shows: {
            en: 'A hand in a white glove, inside the clock',
            vi: 'Một bàn tay đeo găng trắng trong mặt đồng hồ',
        },
        next: {
            en: 'Right after the click, next to the clock: somebody is taking the hands! Next, Ms. Vy slips, with her soup.',
            vi: 'Đúng lúc, đúng chỗ: có người đang lấy kim! Tiếp theo chị Vy trượt chân ở bàn số hai.',
        },
    },
    slip: {
        from: 'vy',
        want: { en: 'Why did Ms. Vy slip?', vi: 'Vì sao chị Vy trượt chân?' },
        shows: {
            en: 'Ms. Vy falls. Something small shines under her foot',
            vi: 'Chị Vy đang ngã, dưới chân có vật nhỏ sáng loáng',
        },
        next: {
            en: 'There is something shiny under her foot! And the soup runs on, towards An.',
            vi: 'Dưới chân chị có vật gì nhỏ sáng loáng! Còn súp thì chảy về phía ghế An.',
        },
    },
    box: {
        from: 'an',
        want: {
            en: 'What happened to the turtle?',
            vi: 'Chuyện gì xảy ra với con rùa?',
        },
        shows: {
            en: "Soup under the seat. Pebble's box lies on its side, open",
            vi: 'Súp chảy dưới ghế, hộp của Pebble đổ nghiêng, nắp mở',
        },
        next: {
            en: 'The soup pushed the box over, and Pebble walked away.',
            vi: 'Súp chảy tới làm hộp đổ, và Pebble bò đi mất.',
        },
    },
};
/** Why a flash showed nothing. */
export const misses = {
    early: {
        en: 'Too early: nothing has happened here yet. Wait for the noise.',
        vi: 'Chụp sớm quá, chưa có gì xảy ra. Đợi nghe thấy tiếng động đã.',
    },
    late: {
        en: 'Too late: it is over. Press E right after the noise.',
        vi: 'Chụp trễ rồi, chuyện đã xong. Nghe tiếng động là bấm E ngay.',
    },
    place: {
        en: 'The right moment, but the wrong place. Read again who was where.',
        vi: 'Đúng lúc nhưng sai chỗ. Đọc lại lời kể xem chuyện xảy ra ở đâu.',
    },
    bumped: {
        en: 'Somebody ran into me, and one flash is gone! Next to the seats I am out of the way.',
        vi: 'Có người va vào Bu, mất một lần chớp! Nghe bước chân thì nép vào sát ghế.',
    },
    empty: {
        en: 'No flash left. Pull the red cord and start again at 5:18. The photos I have stay with me.',
        vi: 'Hết đèn chớp rồi. Kéo dây đỏ để quay lại 5:18. Ảnh đã chụp vẫn còn.',
    },
    over: {
        en: 'The tunnel is over, and a photo is still missing. Pull the red cord: what I have stays.',
        vi: 'Ra khỏi hầm rồi mà còn thiếu ảnh. Kéo dây đỏ để thử lại, ảnh đã chụp vẫn còn.',
    },
} satisfies Record<string, Text>;

/** What is heard, for those who do not hear it. */
export const noises = {
    hand: { en: 'click!', vi: 'cạch!' },
    slip: { en: 'whoops... crash!', vi: 'oái... xoảng!' },
    box: { en: 'thump!', vi: 'bịch!' },
} satisfies Record<PhotoId, Text>;

export const grammar: readonly { title: Text; note: Text }[] = [
    {
        title: { en: 'What happened?', vi: 'Chuyện gì đã xảy ra?' },
        note: {
            en: 'The past simple is for what happened and was over. Did you hear anything? I heard a click. Then I slipped.',
            vi: 'Quá khứ đơn kể việc đã xảy ra rồi xong: “I heard a click. Then I slipped.” Câu hỏi dùng did + động từ nguyên: “Did you hear anything?”',
        },
    },
    {
        title: {
            en: 'What was going on just then?',
            vi: 'Lúc đó đang diễn ra chuyện gì?',
        },
        note: {
            en: 'The past continuous is for what was going on: was or were + -ing. I was feeding my turtle when the lights went out. The short thing breaks in with “when”, the long one can start with “while”.',
            vi: 'Quá khứ tiếp diễn kể việc đang làm dở: was/were + V-ing. “I was feeding my turtle when the lights went out.” Việc xen ngang đi với “when”, việc kéo dài có thể đi với “while”.',
        },
    },
    {
        title: { en: 'Who or what did it?', vi: 'Ai hay cái gì gây ra?' },
        note: {
            en: 'When you ask for the one that did it, there is no “did”: What woke you up? Who took the hands?',
            vi: 'Khi hỏi chính người hay vật gây ra chuyện, không dùng “did”: “What woke you up?” “Who took the hands?”',
        },
    },
];
export const tip: Text = {
    en: 'The train lives through the same forty minutes again and again. What Bu holds or has written down stays. A red cord in every carriage takes you back.',
    vi: 'Con tàu cứ sống lại đúng bốn mươi phút. Thứ Bu cầm và ghi chép thì vẫn còn. Mỗi toa có một sợi dây đỏ, kéo là thời gian quay lại.',
};
