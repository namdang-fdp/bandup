/** What is said in chapter 3, and why each answer is right or wrong. */
import type { Line, Text } from '../../../data/types';
import type { Ask } from '../kit/ask';
import { bu, duy, lam, pip } from '../kit/lines';

const t = (en: string, vi: string): Text => ({ en, vi });

export const said = {
    short: [
        bu(
            "It's too short! We can't fix the bridge like this.",
            'Ngắn quá! Kiểu này không sửa cầu được.',
        ),
        duy('So how did it fall?', 'Vậy sao nó sập được?'),
    ],
    nuts: pip(
        'A wish needs a wish-nut. I have three. But you must say what we feel.',
        'Muốn ước phải có hạt ước. Mình có ba hạt. Nhưng bạn phải nói đúng lòng tụi mình.',
    ),
    unheard: pip(
        "The past didn't hear you. Say it again.",
        'Quá khứ chưa nghe thấy. Nói lại đi.',
    ),
    tent: duy(
        "If I had stayed behind the tent, I wouldn't have lost my hat!",
        'Nếu lúc nãy ở sau lều thì mình đã không bay mất mũ!',
    ),
    fixed: [
        duy(
            'I remember it now. I put out the fire. Did I?',
            'Mình nhớ rồi. Mình đã dập lửa. Phải không ta?',
        ),
        lam(
            'The bridge is fine. It was never broken.',
            'Cầu vẫn tốt. Nó có gãy bao giờ đâu.',
        ),
    ],
    tree: duy(
        'I asked that tree a question yesterday. What if I choose the wrong life?',
        'Hôm qua mình hỏi cái cây một câu. Lỡ mình chọn sai đường đời thì sao?',
    ),
    gone: bu(
        "My ticket! Five pieces, and they're all gone!",
        'Vé của mình! Năm mảnh, mất sạch rồi!',
    ),
};

/* Four things that tell about last night */

export type ClueId = 'sign' | 'camera' | 'flag' | 'hole';
export const TIMES = ['8:00', '9:00', '9:10', '9:15'] as const;
export const clues: Record<
    ClueId,
    {
        /** What E does there. */
        word: Text;
        name: Text;
        /** What is to be read, if anything is. */
        reads?: Text;
        line: Line;
        /** The number of the time it belongs to. */
        at: number;
        /** What the timeline says then. */
        event: Text;
        why: Text;
        no: Text;
    }
> = {
    sign: {
        word: t('Turn it over', 'Lật lên'),
        name: t('The sign that lies on its face', 'Tấm bảng nằm úp'),
        reads: t('NO FIRES NEAR THE BRIDGE', 'Không đốt lửa gần cầu'),
        line: duy(
            "I didn't see that. It was cold, so I lit a fire at eight.",
            'Mình không thấy bảng đó. Lạnh quá nên tám giờ mình đốt lửa.',
        ),
        at: 0,
        event: t('Duy lit a fire near the bridge.', 'Duy đốt lửa gần cầu.'),
        why: t(
            '"I lit a fire at eight": that is how it began.',
            '"I lit a fire at eight": đốt lửa lúc tám giờ. Chuyện bắt đầu từ đó.',
        ),
        no: t(
            'Duy says the time himself: "at eight".',
            'Duy nói luôn giờ rồi đó: "at eight".',
        ),
    },
    camera: {
        word: t('Look at the film', 'Xem đoạn phim'),
        name: t("Duy's camera", 'Máy ảnh của Duy'),
        line: duy(
            'I went to film the stars. The fire was still burning.',
            'Mình đi quay sao. Lúc đó lửa vẫn cháy.',
        ),
        at: 1,
        event: t(
            'Duy went to film the stars. The fire was still burning.',
            'Duy đi quay sao, lửa vẫn còn cháy.',
        ),
        why: t(
            'The film says 9:00, and the fire was "still burning" then.',
            'Đoạn phim ghi 9:00. Lúc Duy đi, lửa "still burning": vẫn cháy, chưa ai dập.',
        ),
        no: t(
            'Look at the corner of the film: there is the time.',
            'Nhìn góc đoạn phim xem: trên đó có ghi giờ.',
        ),
    },
    flag: {
        word: t('Look at the flag', 'Xem lá cờ'),
        name: t('A torn flag', 'Lá cờ rách'),
        line: lam(
            'The wind got stronger at ten past nine.',
            'Chín giờ mười gió mạnh lên.',
        ),
        at: 2,
        event: t(
            'The wind got stronger. Sparks flew to the rope.',
            'Gió mạnh lên, tàn lửa bay vào dây.',
        ),
        why: t(
            '"Ten past nine" is ten minutes after nine.',
            '"Ten past nine" là chín giờ mười. Gió mạnh thì tàn lửa bay xa.',
        ),
        no: t(
            '"Ten past nine": how many minutes after nine is that?',
            '"Ten past nine" là qua chín giờ mấy phút?',
        ),
    },
    hole: {
        word: t('Knock', 'Gõ cửa'),
        name: t("Pip's hole", 'Hang của Pip'),
        line: pip(
            'I saw the sparks on the rope. I hid under my tail.',
            'Mình thấy tàn lửa bén vào dây. Mình trốn dưới đuôi.',
        ),
        at: 3,
        event: t(
            'The rope burnt, and the bridge fell. Pip saw it and told nobody.',
            'Dây cháy, cầu sập. Pip thấy mà không kể ai.',
        ),
        why: t(
            'Sparks on the rope: a moment later the bridge fell.',
            'Tàn lửa đã bén vào dây, nên ngay sau đó cầu sập. Đây là chuyện cuối cùng.',
        ),
        no: t(
            'When the rope burns, the bridge falls. Was anything after that?',
            'Dây cháy là cầu sập. Sau chuyện đó còn chuyện nào nữa không?',
        ),
    },
};
export const CLUES = Object.keys(clues) as ClueId[];

/* Three who are sorry */

export type SorryId = 'duy' | 'pip' | 'lam';
const aloud = [
    'I wish I had put out the fire.',
    'I wish I had told somebody.',
    "I wish I hadn't gone home early.",
] as const;
const PAST = t(
    'It is over and cannot change: "I wish" + "had" + third form.',
    'Chuyện đã rồi: "I wish" + "had" + V3 là tiếc vì đã không làm vậy.',
);
export const sorry: Record<SorryId, Ask> = {
    duy: {
        id: 'sorry duy',
        to: { who: 'duy', pose: 'sad', wrong: 'tired' },
        item: t('for Duy', 'nói giúp Duy'),
        why: t(
            'Duy went away while the fire was burning. What is he sorry about?',
            'Duy đi mà không dập lửa. Giờ Duy tiếc điều gì?',
        ),
        pieces: ['put out the fire', 'I have', 'I had', 'I wish'],
        answer: ['I wish', 'I had', 'put out the fire'],
        meaning: 'Ước gì mình đã dập lửa.',
        wrong: [
            {
                pieces: ['I have'],
                line: duy(
                    "I have? No, I haven't. That's the problem!",
                    'Rồi á? Chưa. Chưa nên mới có chuyện!',
                ),
                why: t(
                    '"I have" would mean that he did it. He is sorry because he did not.',
                    '"I have put out…" nghĩa là đã dập rồi. Duy tiếc vì chưa dập, nên là "I had".',
                ),
            },
        ],
        because: PAST,
        page: 1,
        aloud: [aloud[0], aloud[1], aloud[2]],
    },
    pip: {
        id: 'sorry pip',
        to: { who: 'pip', pose: 'sad', wrong: 'panic' },
        item: t('for Pip', 'nói giúp Pip'),
        why: t(
            'Pip saw the sparks and said nothing. What is Pip sorry about?',
            'Pip thấy tàn lửa mà không kể ai. Giờ Pip tiếc điều gì?',
        ),
        pieces: ['tell somebody', 'I wish', 'told somebody', 'I had'],
        answer: ['I wish', 'I had', 'told somebody'],
        meaning: 'Ước gì mình đã kể cho ai đó.',
        wrong: [
            {
                pieces: ['tell somebody'],
                line: pip(
                    "Tell them now? It's too late. It was last night.",
                    'Kể bây giờ á? Muộn rồi. Chuyện đêm qua mà.',
                ),
                why: t(
                    'After "had" comes the third form: tell, told, told.',
                    'Sau "had" là V3: tell, told, told. Chuyện đêm qua, không phải bây giờ.',
                ),
            },
        ],
        because: t(
            'Pip did not tell. So the wish is: "I had told".',
            'Thật ra Pip đã không kể. Ước ngược lại: "I had told somebody".',
        ),
        page: 1,
        aloud: [aloud[1], aloud[0], aloud[2]],
    },
    lam: {
        id: 'sorry lam',
        to: { who: 'lam', pose: 'worried', wrong: 'calm' },
        item: t('for Ms. Lam', 'nói giúp cô Lam'),
        why: t(
            'Ms. Lam went home early last night. What is she sorry about?',
            'Tối qua cô Lam về sớm nên không ai canh rừng. Giờ cô tiếc điều gì?',
        ),
        pieces: ['I had', 'gone home early', "I hadn't", 'I wish'],
        answer: ['I wish', "I hadn't", 'gone home early'],
        meaning: 'Ước gì cô đã không về sớm.',
        wrong: [
            {
                pieces: ['I had'],
                line: lam(
                    "But I did go home early! That's why I'm sorry.",
                    'Thì cô về sớm thật mà! Cho nên cô mới tiếc.',
                ),
                why: t(
                    'She did it and is sorry. So she wishes she had not.',
                    'Đã làm mà tiếc thì ước là đã không làm: "I hadn\'t".',
                ),
            },
        ],
        because: t(
            'She did go home early, so the wish is the opposite: "I hadn\'t gone".',
            'Cô đã về sớm thật, nên điều ước là ngược lại: "I hadn\'t gone".',
        ),
        page: 1,
        aloud: [aloud[2], aloud[0], aloud[1]],
    },
};
export const SORRY = Object.keys(sorry) as SorryId[];

/* What if it had been different? */

export type LinkId = 'lit' | 'fire' | 'wind' | 'call';
/** In the order of the evening. */
export const LINKS: readonly LinkId[] = ['lit', 'fire', 'wind', 'call'];
const to = { who: 'pip', pose: 'smirk', wrong: 'sad' } as const;
const UNREAL = t(
    'It did not happen. "If" + "had" + third form, then "would have" + third form.',
    'Chuyện đã không xảy ra: "If" + "had" + V3, rồi "would have" + V3.',
);
const wrongOf = (...pieces: string[]) => ({
    pieces,
    line: said.unheard,
    why: t(
        'That sounds as if it really happened. You want another past: "had" and "would have".',
        'Nói vậy là chuyện có thật. Muốn quá khứ khác đi thì cần "had" + V3 và "would have" + V3.',
    ),
});
export const links: Record<
    LinkId,
    {
        time: string;
        /** What you would change. */
        name: Text;
        ask: Ask;
        /** What comes of it, when it does not save the bridge. */
        result?: Line;
        why?: Text;
    }
> = {
    lit: {
        time: '8:00',
        name: t('Duy lit a fire', 'Duy đốt lửa'),
        ask: {
            id: 'link lit',
            to,
            item: t('8:00', '8:00'),
            why: t(
                'Imagine the evening without a fire. What would Duy have done?',
                'Thử nghĩ: tối đó không có lửa thì Duy đã làm gì?',
            ),
            pieces: [
                'he will go home',
                "Duy hadn't lit a fire",
                'If',
                'he would have gone home',
            ],
            answer: ['If', "Duy hadn't lit a fire", 'he would have gone home'],
            also: [['he would have gone home', 'If', "Duy hadn't lit a fire"]],
            meaning: 'Nếu Duy không đốt lửa thì bạn ấy đã đi về.',
            wrong: [wrongOf('he will go home')],
            because: UNREAL,
            page: 2,
        },
        result: pip(
            'No Duy, no help with the rope. Bring him back!',
            'Không có Duy thì ai phụ kéo dây. Trả bạn ấy lại đây!',
        ),
        why: t(
            'The sentence is right, but without a fire Duy would have gone home. Choose another one.',
            'Câu đúng, nhưng không có lửa thì Duy đã về, không còn ai giúp. Chọn chuyện khác nhé.',
        ),
    },
    fire: {
        time: '9:00',
        name: t('The fire was still burning', 'Lửa vẫn còn cháy'),
        ask: {
            id: 'link fire',
            to,
            item: t('9:00', '9:00'),
            why: t(
                'Imagine Duy and the fire before he went to the stars. What about the bridge?',
                'Thử nghĩ: Duy dập lửa rồi mới đi quay sao thì cây cầu sao?',
            ),
            pieces: [
                "the bridge wouldn't have burned",
                'Duy put out the fire',
                'Duy had put out the fire',
                'If',
            ],
            answer: [
                'If',
                'Duy had put out the fire',
                "the bridge wouldn't have burned",
            ],
            also: [
                [
                    "the bridge wouldn't have burned",
                    'If',
                    'Duy had put out the fire',
                ],
            ],
            meaning: 'Nếu Duy đã dập lửa thì cầu đâu có cháy.',
            wrong: [wrongOf('Duy put out the fire')],
            because: UNREAL,
            page: 2,
        },
    },
    wind: {
        time: '9:10',
        name: t('The wind got stronger', 'Gió mạnh lên'),
        ask: {
            id: 'link wind',
            to,
            item: t('9:10', '9:10'),
            why: t(
                'Imagine a quiet evening. Where would the sparks have gone?',
                'Thử nghĩ: gió cứ nhẹ như cũ thì tàn lửa có bay tới dây không?',
            ),
            pieces: [
                "the sparks don't reach the rope",
                'If',
                "the sparks wouldn't have reached the rope",
                "the wind hadn't got stronger",
            ],
            answer: [
                'If',
                "the wind hadn't got stronger",
                "the sparks wouldn't have reached the rope",
            ],
            also: [
                [
                    "the sparks wouldn't have reached the rope",
                    'If',
                    "the wind hadn't got stronger",
                ],
            ],
            meaning: 'Nếu gió không mạnh lên thì tàn lửa đã không bay tới dây.',
            wrong: [wrongOf("the sparks don't reach the rope")],
            because: UNREAL,
            page: 2,
        },
        result: pip(
            'True! But nobody can change the wind. Choose a person.',
            'Đúng! Mà không ai đổi được gió. Chọn một người đi.',
        ),
        why: t(
            'The sentence is right, but the wind does not listen. Choose what somebody did.',
            'Câu đúng, nhưng gió đâu nghe lời ai. Chọn một việc do người làm.',
        ),
    },
    call: {
        time: '9:15',
        name: t('Pip told nobody', 'Pip không kể ai'),
        ask: {
            id: 'link call',
            to,
            item: t('9:15', '9:15'),
            why: t(
                'Imagine Pip on the radio at a quarter past nine. When would she have come?',
                'Thử nghĩ: 9:15 Pip gọi cô Lam thì mấy giờ cô tới nơi?',
            ),
            pieces: [
                'If',
                'she would have arrived at half past nine',
                'Pip called Ms. Lam',
                'Pip had called Ms. Lam',
            ],
            answer: [
                'If',
                'Pip had called Ms. Lam',
                'she would have arrived at half past nine',
            ],
            also: [
                [
                    'she would have arrived at half past nine',
                    'If',
                    'Pip had called Ms. Lam',
                ],
            ],
            meaning: 'Nếu Pip gọi cô Lam thì chín giờ rưỡi cô đã tới.',
            wrong: [wrongOf('Pip called Ms. Lam')],
            because: UNREAL,
            page: 2,
        },
        result: lam('Fifteen minutes too late!', 'Trễ mười lăm phút!'),
        why: t(
            'The sentence is right, but at half past nine the bridge was gone: it fell at 9:15.',
            'Câu đúng, nhưng "half past nine" là 9:30, mà cầu sập lúc 9:15. Chọn chuyện sớm hơn.',
        ),
    },
};

export const hints = {
    look: t(
        'Four things know something about last night. Look at each of them, and find its time.',
        'Có bốn món biết chuyện đêm qua. Xem từng món, rồi xếp nó vào đúng giờ.',
    ),
    chain: t(
        'So that is how it was: a fire, the wind, the rope, the bridge. Talk to Pip.',
        'Vậy là rõ: lửa, gió, dây, rồi cầu sập. Giờ hỏi Pip xem sửa được không.',
    ),
    ready: t(
        'Three wish-nuts! At the ashes you can change one thing of last night.',
        'Đủ ba hạt ước! Tới đống tro, chọn một chuyện của đêm qua để sửa.',
    ),
    empty: t(
        'No nut left. Say once more what somebody is sorry about, and you get one.',
        'Hết hạt ước rồi. Nói lại một lời tiếc với ai cũng được, sẽ có thêm một hạt.',
    ),
    more: t(
        'One more nut. Back to the ashes!',
        'Thêm một hạt rồi. Quay lại đống tro nào!',
    ),
    night: t(
        "Nine o'clock last night, and 60 seconds. Hang up the lantern, get water, put out the fire.",
        'Chín giờ đêm qua, chỉ có 60 giây! Treo đèn, múc nước, rồi dập lửa.',
    ),
    spilled: t(
        'The wind! "If I had stayed behind the tent…": stand there when it blows.',
        'Gió hất hết nước! Duy vừa nói "behind the tent": gió tới thì nấp sau lều.',
    ),
    dry: t(
        'The tent keeps the wind away. Go on!',
        'Sau lều không có gió, nước còn nguyên. Đi tiếp!',
    ),
    dark: t(
        'You cannot see the water yet. Hang the lantern on the post.',
        'Tối quá, chưa thấy nước đâu. Treo đèn lên cột trước đã.',
    ),
    hung: t(
        'Now you can see the stream. Get some water.',
        'Thấy suối rồi. Múc nước thôi.',
    ),
    late: t(
        'The minute is over. The fire stays as small as you made it. Once more!',
        'Hết một phút rồi! Lửa vẫn nhỏ như lúc nãy, không mất hạt ước. Vào lại thôi.',
    ),
    smaller: t(
        'The fire is smaller. Again!',
        'Lửa nhỏ bớt rồi. Thêm nước nữa!',
    ),
    out: t(
        'The fire is out. Now the evening has another end!',
        'Lửa tắt rồi! Từ giờ đêm qua có một kết cục khác.',
    ),
};
export const goals = {
    find: (n: number) =>
        t(
            `Find out what happened last night · ${n}/4`,
            `Tìm xem đêm qua có chuyện gì · ${n}/4`,
        ),
    pip: t('Give Pip the honey', 'Đưa Pip hũ mật ong'),
    sorry: (n: number) =>
        t(
            `Say for everybody what they are sorry about · ${n}/3`,
            `Nói giúp mỗi người điều họ tiếc · ${n}/3`,
        ),
    change: t(
        'Choose one thing to change, so that the bridge stays',
        'Chọn một chuyện để sửa, cho cầu còn nguyên',
    ),
    nut: t('Get one more wish-nut', 'Kiếm thêm một hạt ước'),
    again: t('Go back into last night', 'Vào lại đêm qua'),
    lantern: t('Hang the lantern next to the stream', 'Treo đèn bên suối'),
    water: t('Get water from the stream', 'Múc nước dưới suối'),
    fire: (n: number) =>
        t(`Pour it on the fire · ${n}/3`, `Tưới vào đống lửa · ${n}/3`),
};
export const quest = t('How did the bridge fall?', 'Vì sao cầu sập?');
export const grammar = [
    {
        title: t('What really happened', 'Chuyện có thật'),
        note: t(
            'Duy lit a fire. The bridge burned.',
            'Quá khứ đơn: chuyện đã xảy ra thật.',
        ),
    },
    {
        title: t('I wish I had …', 'Tiếc chuyện đã qua'),
        note: t(
            'I wish I had told somebody.',
            'I wish + had + V3. Đã làm mà tiếc thì "I hadn\'t".',
        ),
    },
    {
        title: t('Another past', 'Quá khứ khác đi'),
        note: t(
            "If Duy had put out the fire, the bridge wouldn't have burned.",
            'If + had + V3, would have + V3: cả hai vế đều không có thật.',
        ),
    },
];
export const ending = {
    title: t('The bridge never fell!', 'Cầu chưa từng sập!'),
    who: 'duy' as const,
    pose: 'happy' as const,
    known: [
        t(
            'Sparks of the fire burnt the rope, and now they never did.',
            'Tàn lửa trại làm cháy dây cầu, và chuyện đó đã được sửa.',
        ),
    ],
    open: [
        t('Who took the five pieces of the ticket?', 'Ai đã lấy năm mảnh vé?'),
    ],
    next: t(
        'Find the ticket before the last bus.',
        'Tìm lại vé trước chuyến xe cuối.',
    ),
};
