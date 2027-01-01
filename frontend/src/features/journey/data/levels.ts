/** The fourteen places of map 5, from the level script of BAND-148. */
import { BLAMED, NAMES } from './cast';
import {
    CAMERA,
    DEDUCTIONS,
    FOX_READS,
    note,
    PAPER_IDS,
    papers,
    STATEMENTS,
} from './culprit';
import type { Clue, ClueId, Level, Line, Suspect, Task, Text } from './types';

const t = (en: string, vi: string): Text => ({ en, vi });
const bu = (en: string, vi: string, more?: Partial<Line>): Line => ({
    who: 'bu',
    en,
    vi,
    ...more,
});
const say = (
    who: Line['who'],
    en: string,
    vi: string,
    more?: Partial<Line>,
): Line => ({ who, en, vi, ...more });

const gap = (
    id: string,
    prompt: string,
    vi: string,
    accept: string[],
    chips: string[],
    quote?: string,
    reply?: Line[],
): Task => ({
    id,
    type: 'gap',
    quote,
    prompt: t(prompt, vi),
    accept,
    chips,
    reply,
});

const choice = (
    id: string,
    prompt: string,
    vi: string,
    options: string[],
    answer: number,
    reply?: Line[],
): Task => ({
    id,
    type: 'choice',
    prompt: t(prompt, vi),
    options,
    answer,
    reply,
});

const BU_HOME = { x: 0.5, y: 0.9, size: 0.34 };
const LEFT = { x: 0.34, y: 0.93, size: 0.33 };
const RIGHT_OF = { x: 0.62, y: 0.95, size: 0.66 };

function first(): Level {
    const task = (
        n: number,
        prompt: string,
        vi: string,
        options: string[],
        answer: number,
        reply?: Line[],
    ) => choice(`1-${n}`, prompt, vi, options, answer, reply);
    return {
        n: 1,
        title: t('A strange message', 'Tin nhắn lạ'),
        skill: 'vocabulary',
        scene: { background: 'room', actors: [], bu: BU_HOME, rain: true },
        desk: { type: 'message' },
        intro: [
            bu(
                'The app says it was delivered. But there is nothing here!',
                'App báo đã giao. Nhưng ở đây chẳng có gì cả!',
                { bu: 'confused' },
            ),
            bu(
                "Let's ask the parcel shop. Help me choose the right words.",
                'Mình hỏi tiệm giao hàng nhé. Giúp mình chọn đúng từ.',
                { bu: 'think' },
            ),
        ],
        tasks: [
            task(
                1,
                "My parcel isn't here. Who should I ___?",
                'Gói hàng của mình không có ở đây. Mình nên liên hệ ai?',
                ['whisper', 'contact', 'pause'],
                1,
                [
                    say(
                        'shop',
                        'You can contact us here. What happened?',
                        'Bạn liên hệ ở đây được. Có chuyện gì thế?',
                    ),
                ],
            ),
            task(
                2,
                'I called you, but we were ___.',
                'Mình đã gọi, nhưng bị ngắt máy giữa chừng.',
                ['hung up', 'called back', 'cut off'],
                2,
            ),
            task(
                3,
                'The ___ is very weak because of the storm.',
                'Sóng rất yếu vì cơn bão.',
                ['signal', 'image', 'message'],
                0,
            ),
            task(
                4,
                "Please don't ___. I'm checking your order.",
                'Đừng cúp máy. Tôi đang kiểm tra đơn của bạn.',
                ['whisper', 'hang up', 'cut off'],
                1,
            ),
            task(
                5,
                "I'm sending you an ___ from the driver's phone.",
                'Tôi gửi bạn một hình từ điện thoại của tài xế.',
                ['signal', 'image', 'message'],
                1,
            ),
            task(
                6,
                "It isn't very ___. Can you send a bigger one?",
                'Hình không rõ lắm. Gửi tấm lớn hơn được không?',
                ['formal', 'spare', 'clear'],
                2,
            ),
            task(
                7,
                "I'll ___ you ___ in ten minutes.",
                'Mười phút nữa tôi sẽ gọi lại cho bạn.',
                ['call … back', 'cut … off', 'hang … up'],
                0,
                [
                    say(
                        'shop',
                        "Here is the driver's photo. It was taken at 8:05.",
                        'Đây là ảnh tài xế chụp, lúc 8 giờ 5.',
                    ),
                ],
            ),
            {
                id: '1-photo',
                type: 'spot',
                ask: t(
                    'Find three things in the photo.',
                    'Chạm vào 3 điều đáng chú ý trong ảnh.',
                ),
                spots: [
                    {
                        x: 0.5,
                        y: 0.75,
                        right: true,
                        label: t(
                            'The parcel was at the door.',
                            'Gói hàng đã ở cửa.',
                        ),
                    },
                    {
                        x: 0.3,
                        y: 0.9,
                        right: true,
                        label: t(
                            'The ground was already wet.',
                            'Đất đã ướt sẵn.',
                        ),
                    },
                    {
                        x: 0.89,
                        y: 0.18,
                        right: true,
                        label: t(
                            'The old theatre had its lights on.',
                            'Nhà hát cũ đang sáng đèn.',
                        ),
                    },
                ],
            },
        ],
        hook: [
            bu(
                'Nobody has used that theatre for years. So why are the lights on?',
                'Nhà hát đó bỏ hoang bao năm rồi. Sao lại sáng đèn?',
                { bu: 'surprise' },
            ),
        ],
        clues: ['photo'],
    };
}

function order(): Level {
    return {
        n: 2,
        title: t('The order', 'Tờ đơn hàng'),
        skill: 'reading',
        scene: {
            background: 'shop',
            actors: [],
            bu: { x: 0.56, y: 0.93, size: 0.36 },
            rain: true,
        },
        desk: {
            type: 'paper',
            title: 'ORDER #0805',
            rows: [
                'Item: one detective hat',
                'Weight: 200 g',
                'Weight at our shop: 480 g',
                'Request: "Please ring the bell. Don\'t leave it in the rain."',
            ],
        },
        intro: [
            say(
                'shop',
                'This is your order. Read it carefully.',
                'Đây là đơn của bạn. Đọc kỹ nhé.',
            ),
            bu(
                'A detective hat! That was my birthday present to myself.',
                'Mũ thám tử! Quà sinh nhật mình tự tặng đó.',
                { bu: 'happy' },
            ),
        ],
        tasks: [
            choice(
                '2-1',
                'What did Bu request?',
                'Bu đã yêu cầu điều gì?',
                [
                    'The shop should call first.',
                    'The driver should ring the bell.',
                    'The driver should come early.',
                ],
                1,
            ),
            {
                id: '2-2',
                type: 'row',
                prompt: t(
                    'Which detail is strange? Tap the line on the paper.',
                    'Chi tiết nào lạ? Chạm vào dòng đó trên tờ đơn.',
                ),
                answer: 2,
                reply: [
                    bu(
                        'Four hundred and eighty grams? My hat is not that heavy!',
                        '480 gram? Mũ của mình đâu nặng vậy!',
                        { bu: 'surprise' },
                    ),
                ],
            },
            choice(
                '2-3',
                'Something was added, or somebody ___ a detail.',
                'Có thứ được thêm vào, hoặc ai đó đã bỏ sót một chi tiết.',
                ['logged on', 'left out', 'printed out'],
                1,
            ),
            choice(
                '2-4',
                'We want to complain. Which sentence is formal?',
                'Mình muốn khiếu nại. Câu nào trang trọng?',
                [
                    "Hey, my parcel's gone!",
                    'I would like to report a missing parcel.',
                ],
                1,
            ),
            choice(
                '2-5',
                'And which sentence is informal?',
                'Còn câu nào thân mật, suồng sã?',
                [
                    "Hey, my parcel's gone!",
                    'I would like to report a missing parcel.',
                ],
                0,
            ),
            {
                id: '2-6',
                type: 'tiles',
                prompt: t(
                    'Put the steps in order.',
                    'Sắp các bước theo đúng thứ tự.',
                ),
                answer: [
                    'log on',
                    'find the order',
                    'print it out',
                    'report the problem',
                ],
            },
            choice(
                '2-7',
                'Click the ___ to see where your parcel is.',
                'Bấm vào đường dẫn để xem gói hàng đang ở đâu.',
                ['report', 'request', 'link'],
                2,
            ),
        ],
        hook: [
            bu(
                'The hat is only 200 grams. What else is in that box?',
                'Mũ chỉ nặng 200 gram. Trong hộp còn gì nữa?',
                { bu: 'think' },
            ),
        ],
        clues: ['order'],
    };
}

function questions(): Level {
    const build = (n: number, answer: string[], reply: Line): Task => ({
        id: `3-${n}`,
        type: 'tiles',
        ask: t('Build the question.', 'Ghép thành câu hỏi.'),
        answer,
        reply: [reply],
    });
    const nam = (en: string, vi: string, pose: Line['pose'] = 'calm'): Line =>
        say('nam', en, vi, { pose });
    const tag = (
        n: number,
        start: string,
        vi: string,
        options: string[],
        answer: number,
        reply: Line,
    ) => choice(`3-${n}`, `${start}, ___?`, vi, options, answer, [reply]);
    return {
        n: 3,
        title: t('Questions for Nam', 'Hỏi cung Nam'),
        skill: 'grammar',
        scene: {
            background: 'shop',
            actors: [{ who: 'nam', pose: 'calm', ...RIGHT_OF }],
            bu: LEFT,
            rain: true,
        },
        desk: { type: 'interrogate' },
        intro: [
            nam(
                "Me? I only deliver parcels. Ask me anything, but I'm in a hurry.",
                'Mình á? Mình chỉ đi giao hàng. Hỏi gì cũng được, nhưng nhanh nhé.',
            ),
            bu(
                'Good questions get good answers. Here we go.',
                'Hỏi khéo thì mới được trả lời thật. Bắt đầu nào.',
                { bu: 'think' },
            ),
        ],
        warmup: {
            explain: [
                t(
                    'You left it at the door, didn’t you?',
                    'Vế trước khẳng định thì câu hỏi đuôi phủ định, và ngược lại.',
                ),
                t(
                    'Could you tell me where you were?',
                    'Hỏi lịch sự thì không đảo ngữ: không nói "where were you".',
                ),
            ],
            tasks: [
                choice(
                    '3-w1',
                    "You're a student, ___?",
                    'Bạn là sinh viên, đúng không?',
                    ["aren't you", 'are you', "don't you"],
                    0,
                ),
                choice(
                    '3-w2',
                    "Mai didn't call, ___?",
                    'Mai không gọi, phải không?',
                    ["didn't she", 'did she', 'was she'],
                    1,
                ),
                choice(
                    '3-w3',
                    'Could you tell me ___?',
                    'Bạn cho mình biết nhà ga ở đâu được không?',
                    ['where is the station', 'where the station is'],
                    1,
                ),
            ],
        },
        tasks: [
            build(
                1,
                ['What time', 'did', 'you', 'arrive?'],
                nam('At five past eight.', 'Lúc 8 giờ 5.'),
            ),
            build(
                2,
                ['Did', 'you', 'ring', 'the bell?'],
                nam('Yes. Nobody answered.', 'Có. Không ai trả lời.'),
            ),
            build(
                3,
                ['Could you tell me', 'where', 'you', 'went', 'after that?'],
                nam(
                    'To my next customer, across town.',
                    'Tới khách tiếp theo, ở bên kia thành phố.',
                ),
            ),
            tag(
                4,
                'You left the parcel at the door',
                'Anh để gói hàng ở cửa, đúng không?',
                ["don't you", "didn't you", 'did you'],
                1,
                nam('Yes, I did. I swear.', 'Đúng. Mình thề.', 'cross'),
            ),
            tag(
                5,
                "It wasn't open",
                'Gói hàng không bị mở, phải không?',
                ['was it', "wasn't it", 'is it'],
                0,
                nam(
                    'No! Of course not.',
                    'Không! Tất nhiên là không.',
                    'cross',
                ),
            ),
            tag(
                6,
                "You haven't told me everything",
                'Anh chưa kể hết với mình, đúng không?',
                ["haven't you", 'did you', 'have you'],
                2,
                nam(
                    'I... I have to go. Sorry.',
                    'Mình... mình phải đi. Xin lỗi.',
                    'nervous',
                ),
            ),
            {
                id: '3-say',
                type: 'speak',
                prompt: t(
                    'Ask him one more time, out loud.',
                    'Đọc to câu bạn muốn hỏi lại Nam.',
                ),
                options: [
                    'You left the parcel at the door, didn’t you?',
                    'It wasn’t open, was it?',
                    'Where did you buy that helmet?',
                ],
                answer: 0,
                reply: [
                    nam(
                        'I told you! I really have to go.',
                        'Mình nói rồi mà! Mình phải đi thật.',
                        'nervous',
                    ),
                ],
            },
        ],
        hook: [
            bu(
                'Why did he look at the theatre when he said that?',
                'Sao lúc nói câu đó anh ấy lại liếc về phía nhà hát?',
                { bu: 'think' },
            ),
        ],
        clues: ['nam-words'],
    };
}

function faces(): Level {
    const match = (
        n: number,
        start: string,
        vi: string,
        options: string[],
        answers: string[],
        light?: Suspect,
        reply?: Line[],
    ): Task => ({
        id: `4-${n}`,
        type: 'match',
        ask: t(vi, vi),
        start,
        options,
        answers,
        light,
        reply,
    });
    return {
        n: 4,
        title: t('The three suspects', 'Ba nghi phạm'),
        skill: 'grammar',
        scene: {
            background: 'silhouettes',
            actors: [
                {
                    who: 'nam',
                    pose: 'calm',
                    x: 0.3,
                    y: 0.95,
                    size: 0.56,
                    dim: true,
                },
                {
                    who: 'hoa',
                    pose: 'chatty',
                    x: 0.5,
                    y: 0.93,
                    size: 0.52,
                    dim: true,
                },
                {
                    who: 'tu',
                    pose: 'proud',
                    x: 0.7,
                    y: 0.95,
                    size: 0.52,
                    dim: true,
                },
            ],
            rain: true,
        },
        desk: { type: 'lineup' },
        intro: [
            bu(
                "Three people were on my street tonight. Let's put a light on each of them.",
                'Tối nay có ba người ở phố mình. Rọi đèn từng người xem.',
                { bu: 'think' },
            ),
        ],
        warmup: {
            explain: [
                t(
                    'who, that: people. which, that: things.',
                    'who/that chỉ người, which/that chỉ vật.',
                ),
                t(
                    'where: places. whose: belongs to somebody.',
                    'where chỉ nơi chốn, whose chỉ sở hữu.',
                ),
            ],
            tasks: [
                choice(
                    '4-w1',
                    'The girl ___ lives next door is a nurse.',
                    'Cô gái sống cạnh nhà là y tá.',
                    ['which', 'who', 'where'],
                    1,
                ),
                choice(
                    '4-w2',
                    'This is the café ___ we first met.',
                    'Đây là quán nơi chúng mình gặp lần đầu.',
                    ['where', 'which', 'whose'],
                    0,
                ),
                choice(
                    '4-w3',
                    'I know a man ___ dog can open doors.',
                    'Mình biết một người có con chó biết mở cửa.',
                    ['who', 'which', 'whose'],
                    2,
                ),
            ],
        },
        tasks: [
            match(
                1,
                'Nam is the driver…',
                'Nam là tài xế đã mang gói hàng tới.',
                [
                    'which brought the parcel.',
                    'who brought the parcel.',
                    'whose brought the parcel.',
                ],
                ['who brought the parcel.'],
                'nam',
            ),
            match(
                2,
                'Ms. Hoa is the neighbour…',
                'Cô Hoa là người hàng xóm có chiếc ô hồng.',
                [
                    'whose umbrella is magenta.',
                    'who umbrella is magenta.',
                    'which umbrella is magenta.',
                ],
                ['whose umbrella is magenta.'],
                'hoa',
            ),
            match(
                3,
                'Mr. Tu is the guard…',
                'Chú Tư là bảo vệ trông cổng.',
                [
                    'where looks after the gate.',
                    'whose looks after the gate.',
                    'who looks after the gate.',
                ],
                ['who looks after the gate.'],
                'tu',
            ),
            match(
                4,
                'This is the booth…',
                'Đây là cái chốt nơi chú ấy làm việc mỗi tối.',
                [
                    'which he works every night.',
                    'where he works every night.',
                    'who he works every night.',
                ],
                ['where he works every night.'],
            ),
            match(
                5,
                'The card is a clue…',
                'Lá bài là manh mối chưa ai giải thích được.',
                [
                    'who nobody can explain.',
                    'which nobody can explain.',
                    'that nobody can explain.',
                ],
                ['which nobody can explain.', 'that nobody can explain.'],
            ),
            {
                id: '4-6',
                type: 'write',
                rule: 'who',
                prompt: t(
                    'Your turn: "The person who … is …"',
                    'Tự viết một câu: "The person who ... is ..." (có tên một người).',
                ),
                sample: 'The person who took my parcel is Nam.',
                reply: [
                    bu(
                        'Now look at their shoes. All three pairs are wet!',
                        'Giờ nhìn giày họ kìa. Cả ba đôi đều ướt!',
                        { bu: 'surprise' },
                    ),
                    say(
                        'hoa',
                        'I was washing the kitchen floor.',
                        'Tôi vừa lau sàn bếp.',
                        { pose: 'wary' },
                    ),
                    say(
                        'tu',
                        'The roof of my booth leaks.',
                        'Mái chốt của chú bị dột.',
                        { pose: 'shy' },
                    ),
                    say(
                        'nam',
                        'I ride a motorbike in the rain!',
                        'Mình chạy xe máy dưới mưa mà!',
                        { pose: 'cross' },
                    ),
                ],
            },
        ],
        hook: [
            bu(
                "Three people, six wet shoes. That doesn't help at all.",
                'Ba người, sáu chiếc giày ướt. Chẳng giúp được gì cả.',
                { bu: 'confused' },
            ),
        ],
        clues: ['faces'],
    };
}

function stories(): Level {
    const mark = (who: Suspect, answer: number): Task => ({
        id: `5-mark-${who}`,
        type: 'mark',
        who,
        answer,
        ask: t(
            `Mark the sentence where ${NAMES[who]} says where they were after 8:05.`,
            `Đánh dấu câu ${NAMES[who]} nói mình ở đâu sau 8 giờ 5.`,
        ),
    });
    return {
        n: 5,
        title: t('Three stories', 'Ba lời khai'),
        skill: 'listening',
        scene: {
            background: 'booth',
            actors: [],
            bu: { x: 0.36, y: 0.94, size: 0.42 },
            rain: true,
        },
        desk: {
            type: 'radio',
            stations: (['nam', 'hoa', 'tu'] as const).map((who) => ({
                who,
                lines: STATEMENTS[who].map((s) => ({ who, ...s })),
            })),
        },
        intro: [
            bu(
                'I recorded all three of them. Turn the dial and listen as often as you like.',
                'Mình đã thu lời cả ba. Vặn núm dò sóng, nghe bao nhiêu lần cũng được.',
                { bu: 'happy' },
            ),
        ],
        tasks: [
            choice(
                '5-1',
                'Who heard a motorbike?',
                'Ai nghe thấy tiếng xe máy?',
                ['Nam', 'Ms. Hoa', 'Mr. Tu'],
                1,
            ),
            choice(
                '5-2',
                'What did Nam do before he left?',
                'Nam làm gì trước khi đi?',
                [
                    'He called Bu.',
                    'He spoke to a neighbour.',
                    'He took a photo.',
                ],
                2,
            ),
            choice(
                '5-3',
                'How many visitors did Mr. Tu see?',
                'Chú Tư gặp mấy người khách?',
                ['One', 'Two', 'None'],
                0,
            ),
            choice(
                '5-4',
                'Why did Ms. Hoa order food?',
                'Vì sao cô Hoa gọi đồ ăn?',
                [
                    'She had a guest.',
                    "She didn't feel like cooking.",
                    'Her kitchen was wet.',
                ],
                1,
            ),
            mark('nam', 3),
            mark('hoa', 4),
            mark('tu', 4),
        ],
        hook: [
            bu(
                "My parcel came at 8:05 and it was gone by 8:20. One of these three sentences can't be true.",
                'Gói hàng tới lúc 8:05, đến 8:20 thì mất. Một trong ba câu này không thể đúng.',
                { bu: 'think' },
            ),
        ],
        clues: ['statements'],
    };
}

function notebook(): Level {
    return {
        n: 6,
        title: t('The notebook', 'Sổ lời khai'),
        skill: 'grammar',
        scene: {
            background: 'booth',
            actors: [],
            bu: { x: 0.36, y: 0.94, size: 0.42 },
            rain: true,
        },
        desk: { type: 'notebook' },
        intro: [
            bu(
                'A detective writes everything down. But yesterday is the past, so the verbs move back.',
                'Thám tử ghi lại mọi thứ. Kể lại chuyện đã qua thì động từ lùi thì.',
                { bu: 'think' },
            ),
        ],
        warmup: {
            explain: [
                t(
                    '"I left." → He said he had left.',
                    'Lùi một thì: quá khứ đơn thành quá khứ hoàn thành.',
                ),
                t(
                    '"I am tired." → She said she was tired.',
                    'Hiện tại thành quá khứ.',
                ),
                t(
                    'told me… / said that…',
                    '"told" cần người nghe (told me), "said" thì không.',
                ),
            ],
            tasks: [
                choice(
                    '6-w1',
                    '"I am busy." → Lan said she ___ busy.',
                    'Lan nói cô ấy bận.',
                    ['is being', 'was', 'had'],
                    1,
                ),
                choice(
                    '6-w2',
                    '"I lost my key." → Minh said he ___ his key.',
                    'Minh nói anh ấy làm mất chìa khoá.',
                    ['had lost', 'has lost', 'was losing'],
                    0,
                ),
                choice(
                    '6-w3',
                    'Lan ___ me she was busy.',
                    'Lan bảo mình là cô ấy bận.',
                    ['said', 'told'],
                    1,
                ),
            ],
        },
        tasks: [
            gap(
                '6-1',
                'Nam said that he ___ the parcel at the door.',
                'Nam nói anh đã để gói hàng ở cửa.',
                ['had left'],
                ['left', 'had left', 'has left'],
                'I left the parcel at the door.',
            ),
            gap(
                '6-2',
                'Ms. Hoa said she ___ the rain.',
                'Cô Hoa nói cô ghét mưa.',
                ['hated', 'hates'],
                ['hated', 'had hate', 'hating'],
                'I hate the rain.',
            ),
            gap(
                '6-3',
                'She said she ___ outside.',
                'Cô nói cô đã không ra ngoài.',
                ['had not gone'],
                ["didn't went", "hadn't gone", "hasn't gone"],
                "I didn't go outside.",
            ),
            gap(
                '6-4',
                'Mr. Tu ___ me it was a quiet street.',
                'Chú Tư bảo mình đó là con phố yên tĩnh.',
                ['told'],
                ['said', 'told', 'spoke'],
                'It is a quiet street.',
            ),
            gap(
                '6-5',
                'He said he ___ help me.',
                'Chú nói sẽ giúp mình.',
                ['would'],
                ['will', 'would', 'can'],
                'I will help you.',
            ),
            gap(
                '6-6',
                'Nam ___ he had rung the bell.',
                'Sửa lỗi trong câu "Nam said me he had rung the bell."',
                ['told me', 'said', 'said that', 'told me that'],
                ['told me', 'said me', 'told'],
            ),
        ],
        hook: [
            bu(
                'This card smells of dust and old curtains. Like... a theatre.',
                'Lá bài này có mùi bụi và rèm cũ. Giống như... nhà hát.',
                { bu: 'surprise' },
            ),
        ],
        clues: ['card'],
    };
}

function asked(): Level {
    const hoa = (en: string, vi: string, pose: Line['pose']): Line =>
        say('hoa', en, vi, { pose });
    return {
        n: 7,
        title: t('What did I ask?', 'Mình đã hỏi gì'),
        skill: 'grammar',
        scene: {
            background: 'hall',
            actors: [{ who: 'hoa', pose: 'chatty', ...RIGHT_OF }],
            bu: LEFT,
        },
        desk: { type: 'interrogate' },
        intro: [
            hoa(
                'Come in, come in! What a night. Would you like some tea, detective?',
                'Vào đi, vào đi! Đêm gì mà ghê. Thám tử uống trà không?',
                'chatty',
            ),
            bu(
                "I'll write down what we both said, the way a report does.",
                'Mình sẽ ghi lại hai bên đã hỏi gì, như viết báo cáo.',
                { bu: 'think' },
            ),
        ],
        warmup: {
            explain: [
                t(
                    '"Where were you?" → I asked where she had been.',
                    'Tường thuật câu hỏi thì hết đảo ngữ.',
                ),
                t(
                    '"Are you busy?" → I asked if she was busy.',
                    'Câu hỏi Yes/No thì thêm "if".',
                ),
                t(
                    '"Wait!" → She told me to wait.',
                    'Yêu cầu, mệnh lệnh: asked/told somebody (not) to do.',
                ),
            ],
            tasks: [
                choice(
                    '7-w1',
                    '"Where do you live?" → He asked me where ___.',
                    'Anh ấy hỏi mình sống ở đâu.',
                    ['did I live', 'I lived', 'do I live'],
                    1,
                ),
                choice(
                    '7-w2',
                    '"Are you hungry?" → She asked ___ I was hungry.',
                    'Cô ấy hỏi mình có đói không.',
                    ['that', 'what', 'if'],
                    2,
                ),
                choice(
                    '7-w3',
                    '"Please sit down." → He asked me ___ down.',
                    'Ông ấy mời mình ngồi.',
                    ['to sit', 'sit', 'that I sit'],
                    0,
                ),
            ],
        },
        tasks: [
            gap(
                '7-1',
                'I asked her where she ___.',
                'Mình hỏi cô ấy lúc đó ở đâu.',
                ['had been'],
                ['was she', 'had been', 'has been'],
                'Where were you?',
                [hoa('Here. In this house.', 'Ở đây. Trong nhà này.', 'wary')],
            ),
            gap(
                '7-2',
                'I asked her ___ the parcel.',
                'Mình hỏi cô ấy có thấy gói hàng không.',
                ['if she had seen', 'whether she had seen'],
                ['did she see', 'if she had seen', 'that she saw'],
                'Did you see the parcel?',
                [
                    hoa(
                        'A parcel? What parcel?',
                        'Gói hàng? Gói hàng nào?',
                        'surprised',
                    ),
                ],
            ),
            gap(
                '7-3',
                'She asked me what time I ___ to bed.',
                'Cô ấy hỏi mình mấy giờ đi ngủ.',
                ['went'],
                ['went', 'did go', 'go to'],
                'What time do you go to bed, Bu?',
            ),
            gap(
                '7-4',
                'She asked me ___ anyone.',
                'Cô ấy nhờ mình đừng nói với ai.',
                ['not to tell'],
                ['to not told', 'not to tell', "don't tell"],
                "Please don't tell anyone.",
            ),
            gap(
                '7-5',
                'She told me ___ there.',
                'Cô ấy bảo mình chờ ở đó.',
                ['to wait'],
                ['wait', 'waiting', 'to wait'],
                'Wait here!',
            ),
            {
                id: '7-say',
                type: 'speak',
                prompt: t(
                    'Report one of her questions out loud.',
                    'Kể lại thành tiếng một câu cô Hoa đã hỏi.',
                ),
                options: [
                    'She asked me what time I went to bed.',
                    'She asked me where I had bought my shoes.',
                    'She asked me why I liked the rain.',
                ],
                answer: 0,
                reply: [
                    hoa(
                        'Did I ask that? How strange of me!',
                        'Cô hỏi vậy à? Cô lạ ghê!',
                        'surprised',
                    ),
                ],
            },
        ],
        hook: [
            bu(
                'Why does she want to know when I go to bed?',
                'Sao cô ấy lại muốn biết mình đi ngủ lúc nào?',
                { bu: 'think' },
            ),
        ],
        clues: ['hoa-question'],
    };
}

function rumours(): Level {
    const task = (
        n: number,
        prompt: string,
        vi: string,
        options: string[],
        answer: number,
    ) => choice(`8-${n}`, prompt, vi, options, answer);
    return {
        n: 8,
        title: t('Rumours', 'Tin đồn trong ngõ'),
        skill: 'vocabulary',
        scene: {
            background: 'silhouettes',
            actors: [],
            bu: { x: 0.5, y: 0.93, size: 0.34 },
            rain: true,
        },
        desk: { type: 'posters' },
        intro: [
            bu(
                'Look, notes on the pole. The whole alley is talking about the theatre.',
                'Nhìn giấy dán ở cột kìa. Cả ngõ đang bàn về nhà hát.',
                { bu: 'surprise' },
            ),
        ],
        tasks: [
            task(
                1,
                "There's a ___ that the old theatre is haunted.",
                'Có tin đồn nhà hát cũ bị ma ám.',
                ['accident', 'rumour', 'message'],
                1,
            ),
            task(
                2,
                'Some people ___ they have heard music at night.',
                'Vài người khẳng định đã nghe tiếng nhạc ban đêm.',
                ['claim', 'deny', 'doubt'],
                0,
            ),
            task(
                3,
                "Mr. Tu ___ it. He says it's only the wind.",
                'Chú Tư phủ nhận. Chú bảo chỉ là gió.',
                ['pretends', 'assumes', 'denies'],
                2,
            ),
            task(
                4,
                "I ___ that. The wind can't play the piano.",
                'Mình ngờ lắm. Gió đâu biết chơi piano.',
                ['warn', 'doubt', 'pretend'],
                1,
            ),
            task(
                5,
                "Don't ___ you don't know! You were there on Monday.",
                'Đừng giả vờ không biết! Thứ Hai bạn ở đó mà.',
                ['assume', 'doubt', 'pretend'],
                2,
            ),
            task(
                6,
                'Never ___ something is true because everybody says so.',
                'Đừng bao giờ mặc định điều gì đúng chỉ vì ai cũng nói thế.',
                ['deny', 'assume', 'warn'],
                1,
            ),
            {
                id: '8-sort',
                type: 'sort',
                ask: t(
                    'Stamp each note: fact or rumour?',
                    'Đóng dấu từng mẩu: sự thật hay tin đồn?',
                ),
                items: [
                    {
                        ...t(
                            'The lights were on at 8:05.',
                            'Lúc 8:05 đèn đang sáng.',
                        ),
                        fact: true,
                    },
                    {
                        ...t('A ghost took the parcel.', 'Ma lấy gói hàng.'),
                        fact: false,
                    },
                    {
                        ...t('The box weighed 480 g.', 'Cái hộp nặng 480 g.'),
                        fact: true,
                    },
                    {
                        ...t(
                            'Ms. Hoa never sleeps.',
                            'Cô Hoa không bao giờ ngủ.',
                        ),
                        fact: false,
                    },
                ],
            },
        ],
        hook: [
            bu(
                'Lights and music, every night this week. Somebody is using that theatre.',
                'Tuần này đêm nào cũng đèn và nhạc. Có người đang dùng nhà hát.',
                { bu: 'think' },
            ),
        ],
        clues: ['theatre'],
    };
}

const SAMPLE_LETTER =
    'Dear Lan, Thank you for your letter. I am sorry about the noise. I will investigate the theatre tonight and talk to the people who use it. If there is a problem, I will sort it out quickly. I will contact you tomorrow and tell you what I have found. Yours sincerely, Tu';

function complaint(): Level {
    return {
        n: 9,
        title: t('A letter of complaint', 'Thư khiếu nại'),
        skill: 'vocabulary',
        scene: {
            background: 'booth',
            actors: [
                { who: 'tu', pose: 'sleepy', x: 0.64, y: 0.96, size: 0.64 },
            ],
            bu: LEFT,
            rain: true,
        },
        desk: {
            type: 'letter',
            from: [
                t('Dear Mr. Tu,', 'Gửi chú Tư,'),
                t(
                    'I am writing to complain about the noise from the old theatre. Last night three people went in at ten o’clock with boxes and balloons. I asked them to be quiet, but they refused to explain what was going on.',
                    'Cháu viết thư để phàn nàn về tiếng ồn từ nhà hát cũ. Tối qua lúc 10 giờ có ba người mang hộp và bóng bay đi vào. Cháu nhờ họ giữ yên lặng, nhưng họ không chịu giải thích đang làm gì.',
                ),
                t(
                    'Could you please investigate and sort it out?',
                    'Chú xem xét và giải quyết giúp cháu được không?',
                ),
                t('Yours sincerely, Lan', 'Trân trọng, Lan'),
            ],
        },
        intro: [
            say(
                'tu',
                'A letter from a tenant. My eyes are tired, so read it for me.',
                'Thư của người thuê trọ. Chú mỏi mắt, đọc giúp chú.',
                { pose: 'sleepy' },
            ),
        ],
        tasks: [
            choice(
                '9-1',
                'What is the purpose of the letter?',
                'Lá thư viết để làm gì?',
                ['To invite', 'To complain', 'To warn'],
                1,
            ),
            choice(
                '9-2',
                'What did the three people carry?',
                'Ba người đó mang theo gì?',
                [
                    'Bags and umbrellas',
                    'Cards and torches',
                    'Boxes and balloons',
                ],
                2,
            ),
            choice(
                '9-3',
                'Did they explain?',
                'Họ có giải thích không?',
                ['Yes, politely.', 'No, they refused.', "Lan didn't ask them."],
                1,
                [
                    say(
                        'tu',
                        'Balloons? Ahem. Well, you write the answer for me.',
                        'Bóng bay à? E hèm. Thôi, cháu viết thư trả lời giúp chú.',
                        { pose: 'shy' },
                    ),
                ],
            ),
            {
                id: '9-letter',
                type: 'letter',
                openings: [
                    'Hey Lan, what’s up?',
                    'Thank you for your letter.',
                    'I want money.',
                ],
                ideas: [
                    { text: 'say you will investigate', right: true },
                    { text: 'say you will report back', right: true },
                    { text: 'say it is not your problem', right: false },
                    { text: 'invite her to a party', right: false },
                ],
                closings: ['Bye bye!', 'Yours sincerely,', 'Love you,'],
                words: [
                    'investigate',
                    'sort',
                    'complain',
                    'warn',
                    'refuse',
                    'convince',
                    'theory',
                    'purpose',
                ],
                sample: SAMPLE_LETTER,
            },
        ],
        hook: [
            bu(
                "Three people. Boxes. Balloons? This isn't a normal crime.",
                'Ba người. Hộp. Bóng bay? Đây không phải vụ trộm bình thường.',
                { bu: 'confused' },
            ),
        ],
        clues: ['lan-letter'],
    };
}

function tenPast(culprit: Suspect): Level {
    const cards = papers(culprit);
    const camera = {
        id: 'camera',
        who: culprit,
        title: t("Camera at Bu's door, 8:12", 'Camera trước nhà Bu, 8:12'),
        text: '',
        image: `cam-${culprit}`,
    };
    const fits = (who: Suspect): Task => ({
        id: `10-${PAPER_IDS[who]}`,
        type: 'choice',
        prompt: t(
            `Look at "${cards.find((c) => c.who === who)!.title.en}". Does it fit what ${NAMES[who]} said?`,
            `Giấy này có khớp với lời khai của ${NAMES[who]} không?`,
        ),
        options: ['Fits', "Doesn't fit"],
        answer: who === culprit ? 1 : 0,
    });
    const things = ['yellow backpack', 'magenta umbrella', 'flashlight'];
    return {
        n: 10,
        title: t('Ten past eight', 'Tám giờ mười'),
        skill: 'reading',
        scene: {
            background: 'cork',
            actors: [],
            bu: { x: 0.24, y: 0.97, size: 0.34 },
        },
        desk: { type: 'documents', cards: [...cards, camera] },
        intro: [
            bu(
                'Four pieces of paper. Do they match what the three of them told us?',
                'Bốn mẩu bằng chứng. Chúng có khớp với lời ba người không?',
                { bu: 'think' },
            ),
        ],
        tasks: [
            fits('nam'),
            fits('hoa'),
            fits('tu'),
            {
                id: '10-link',
                type: 'link',
                ask: t(
                    "Pick the two cards that can't both be true.",
                    'Chọn hai mẩu không thể cùng đúng, rồi nối dây.',
                ),
                answer: [`said-${culprit}`, PAPER_IDS[culprit]],
            },
            choice(
                '10-camera',
                'Look at the camera picture. "I can see a ___."',
                'Nhìn ảnh camera lúc 8:12. Bạn thấy gì?',
                things,
                things.indexOf(CAMERA[culprit].thing),
            ),
        ],
        hook: [
            say(
                'narrator',
                'A note slides under the door. No name on it.',
                'Một mẩu giấy luồn qua khe cửa. Không ký tên.',
            ),
            say(
                'fox',
                note(culprit),
                'Tôi thấy người đó ôm hộp chạy lúc 8:12. Tin tôi đi.',
            ),
            bu(
                'Two clues point one way. One note points another way. Who wrote it?',
                'Hai manh mối chỉ một hướng, mẩu giấy lại chỉ hướng khác. Ai viết nó?',
                { bu: 'confused' },
            ),
        ],
        clues: ['paper', 'camera', 'note'],
    };
}

/** The sentence a statement card carries on the board. */
const SAID_WHERE: Record<Suspect, number> = { nam: 3, hoa: 4, tu: 4 };

function mustHave(culprit: Suspect): Level {
    const [one, two, three] = DEDUCTIONS[culprit];
    const wrong: Record<Suspect, [string, string][]> = {
        nam: [
            [
                'He must have gone straight to his customer.',
                "He can't have gone to work.",
            ],
            [
                "He can't have come back to Bu's house.",
                "He must come back to Bu's house.",
            ],
            [
                'Mr. Tu must have been at the door at 8:12.',
                "Mr. Tu can't be at the door now.",
            ],
        ],
        hoa: [
            ['She must have stayed at home.', "She can't stay at home."],
            [
                "She can't have gone out in the rain.",
                'She must go out in the rain.',
            ],
            [
                'Nam must have been at the door at 8:12.',
                "Nam can't be at the door now.",
            ],
        ],
        tu: [
            ['He must have been in his booth.', "He can't be in his booth."],
            [
                "He can't have walked to Bu's house.",
                "He must walk to Bu's house.",
            ],
            [
                'Ms. Hoa must have been at the door at 8:12.',
                "Ms. Hoa can't be at the door now.",
            ],
        ],
    };
    const conclude = (n: number, right: Text, prompt: Text): Task => {
        const [a, b] = wrong[culprit][n];
        const options = [
            [right.en, a, b],
            [a, right.en, b],
            [b, a, right.en],
        ][n];
        return {
            id: `11-${n + 1}`,
            type: 'speak',
            prompt,
            options,
            answer: n,
            reply: [bu(right.en, right.vi, { bu: 'proud' })],
        };
    };
    const cards = papers(culprit);
    const mine = cards.find((c) => c.who === culprit)!;
    return {
        n: 11,
        title: t('It must have been...', 'Chắc hẳn là...'),
        skill: 'grammar',
        scene: {
            background: 'cork',
            actors: [],
            bu: { x: 0.24, y: 0.97, size: 0.34 },
        },
        desk: {
            type: 'board',
            cards: [
                {
                    id: 'said',
                    who: culprit,
                    title: t(`${NAMES[culprit]} said`, 'Lời khai'),
                    text: STATEMENTS[culprit][SAID_WHERE[culprit]].en,
                },
                mine,
                {
                    id: 'camera',
                    title: t('Camera, 8:12', 'Camera 8:12'),
                    text: '',
                    image: `cam-${culprit}`,
                },
                cards.find((c) => c.who === BLAMED[culprit])!,
            ],
        },
        intro: [
            bu(
                "Time to think. What happened, what didn't, and what maybe did?",
                'Đến lúc suy luận. Chuyện gì chắc chắn xảy ra, chắc chắn không, hay có thể?',
                { bu: 'think' },
            ),
        ],
        warmup: {
            explain: [
                t('He must have taken it.', 'Chắc hẳn đã làm (có bằng chứng).'),
                t("He can't have taken it.", 'Không thể nào đã làm.'),
                t('He might have taken it.', 'Có thể đã làm, chưa chắc.'),
            ],
            tasks: [
                choice(
                    '11-w1',
                    'The street is wet. It ___ rained.',
                    'Đường ướt. Hẳn là trời đã mưa.',
                    ["can't have", 'must have', 'must had'],
                    1,
                ),
                choice(
                    '11-w2',
                    'Linh was in Hue all day. She ___ seen you here.',
                    'Linh ở Huế cả ngày. Cô ấy không thể đã thấy bạn ở đây.',
                    ["can't have", 'must have', "can't had"],
                    0,
                ),
                choice(
                    '11-w3',
                    "I'm not sure. He ___ missed the bus.",
                    'Mình không chắc. Có thể anh ấy lỡ xe.',
                    ['might has', 'must have', 'might have'],
                    2,
                ),
            ],
        },
        tasks: [
            conclude(
                0,
                one,
                t(
                    'His or her own words against the paper. What do you conclude?',
                    'Nối lời khai với giấy tờ. Bạn kết luận gì? Nói hoặc chọn.',
                ),
            ),
            conclude(
                1,
                two,
                t(
                    'Add the camera. What happened?',
                    'Thêm ảnh camera. Chuyện gì đã xảy ra?',
                ),
            ),
            conclude(
                2,
                three,
                t(
                    'Now the note. What about the person it blames?',
                    'Còn mẩu giấy. Người bị nó tố thì sao?',
                ),
            ),
            choice(
                '11-4',
                'Why did they do it? They ___ an accident.',
                'Vì sao? Có thể họ đã gặp một sự cố.',
                ['must had', 'might have had', 'can have'],
                1,
            ),
            {
                id: '11-5',
                type: 'write',
                rule: 'might',
                prompt: t(
                    'Write one reason with "might have".',
                    'Tự viết một câu với "might have" về lý do.',
                ),
                sample: 'The parcel might have fallen into a puddle.',
            },
        ],
        hook: [
            bu(
                "I know who. But I still don't know why.",
                'Mình biết là ai rồi. Nhưng vẫn chưa biết vì sao.',
                { bu: 'think' },
            ),
        ],
        clues: [],
    };
}

/** One voice on a bad line. Nothing here may tell who it is. */
const CALL: Text[] = [
    t(
        "Hello? Speak up, I can't hear you...",
        'A lô? Nói to lên, không nghe gì...',
    ),
    t(
        "No, don't say it on the phone. Listen.",
        'Không, đừng nói qua điện thoại. Nghe này.',
    ),
    t('Everything has to be ready by nine.', 'Mọi thứ phải xong trước 9 giờ.'),
    t(
        'Bring it to the theatre, and use the back door...',
        'Mang tới nhà hát, đi cửa sau...',
    ),
    t('No, the big one, the big one!', 'Không, cái lớn, cái lớn cơ!'),
    t('And be careful with the candles...', 'Và cẩn thận mấy cây nến...'),
    t("Whatever you do, don't tell Bu.", 'Làm gì thì làm, đừng nói với Bu.'),
    t(
        "Somebody's coming. I have to hang up.",
        'Có người tới. Tôi cúp máy đây.',
    ),
];

function call(): Level {
    return {
        n: 12,
        title: t('The secret call', 'Cuộc gọi bí mật'),
        skill: 'listening',
        scene: {
            background: 'rain-call',
            actors: [],
            bu: { x: 0.68, y: 0.95, size: 0.28 },
            rain: true,
            focus: 0.42,
        },
        desk: {
            type: 'call',
            lines: CALL.map((line) => ({ who: 'caller' as const, ...line })),
        },
        intro: [
            bu(
                'Shh! Somebody is on the phone in the back alley. Tune out the rain.',
                'Suỵt! Có người đang gọi điện ở ngõ sau. Chỉnh núm cho bớt tiếng mưa.',
                { bu: 'surprise' },
            ),
        ],
        tasks: [
            choice(
                '12-1',
                'Where must they bring it?',
                'Phải mang tới đâu?',
                ['To the parcel shop', 'To the theatre', "To Bu's house"],
                1,
            ),
            choice(
                '12-2',
                'Which door?',
                'Đi cửa nào?',
                ['The back door', 'The front door', 'The side gate'],
                0,
            ),
            choice(
                '12-3',
                'What time?',
                'Mấy giờ?',
                ['By eight', 'At ten', 'By nine'],
                2,
            ),
            choice(
                '12-4',
                'What must they be careful with?',
                'Phải cẩn thận với thứ gì?',
                ['The cameras', 'The candles', 'The cards'],
                1,
            ),
            choice(
                '12-5',
                'Why did the caller hang up?',
                'Vì sao người gọi cúp máy?',
                [
                    'The phone was broken.',
                    'The rain was too loud.',
                    'Somebody was coming.',
                ],
                2,
            ),
            gap(
                '12-6',
                'The caller told somebody ___ Bu.',
                'Người gọi dặn ai đó đừng nói với Bu.',
                ['not to tell'],
                ["don't tell", 'not to tell', 'to not telling'],
                "Don't tell Bu.",
            ),
        ],
        hook: [
            bu(
                'They all know! The whole street is in this together!',
                'Họ đều biết! Cả phố cùng một phe!',
                { bu: 'surprise' },
            ),
        ],
        clues: ['nine'],
    };
}

function tom(culprit: Suspect): Level {
    const talk = (
        n: number,
        ask: Line,
        options: [string, string, string, string][],
    ): Task => ({
        id: `13-${n}`,
        type: 'talk',
        say: ask,
        options: options.map(([en, vi, reply, replyVi]) => ({
            en,
            vi,
            reply: say('tom', reply, replyVi),
        })),
    });
    const who = NAMES[culprit];
    return {
        n: 13,
        title: t('Talk to Tom', 'Kể với Tom'),
        scene: {
            background: 'noodles',
            actors: [],
            bu: { x: 0.38, y: 0.92, size: 0.34 },
            rain: true,
        },
        desk: { type: 'chat' },
        optional: true,
        intro: [
            say(
                'tom',
                'Detective! Sit down, the soup is hot. Tell me about your case.',
                'Thám tử! Ngồi đi, mì đang nóng. Kể vụ án cho mình nghe.',
            ),
        ],
        tasks: [
            talk(
                1,
                say(
                    'tom',
                    "So, detective, what's your theory?",
                    'Vậy thám tử, giả thuyết của bạn là gì?',
                ),
                [
                    [
                        `I think ${who} took my parcel.`,
                        `Mình nghĩ ${who} đã lấy gói hàng.`,
                        'Oh! That is a serious thing to say.',
                        'Ồ! Nói vậy là nghiêm trọng đấy.',
                    ],
                    [
                        'Somebody is hiding something in the theatre.',
                        'Có người đang giấu gì đó trong nhà hát.',
                        'The theatre? Interesting...',
                        'Nhà hát à? Thú vị đấy...',
                    ],
                ],
            ),
            talk(
                2,
                say(
                    'tom',
                    'Are you sure? What makes you think so?',
                    'Chắc không? Sao bạn nghĩ vậy?',
                ),
                [
                    [
                        "The camera showed something at 8:12, so it can't be a mistake.",
                        'Camera ghi được lúc 8:12, không thể nhầm.',
                        'A camera does not lie. People sometimes do.',
                        'Camera không nói dối. Người thì có lúc.',
                    ],
                    [
                        "One paper doesn't fit the story I heard.",
                        'Có một tờ giấy không khớp lời khai mình nghe.',
                        'Good detective work.',
                        'Làm thám tử khá đấy.',
                    ],
                ],
            ),
            talk(
                3,
                say(
                    'tom',
                    'And what about that note? Who would write that?',
                    'Còn mẩu giấy đó? Ai lại viết thế?',
                ),
                [
                    [
                        'Somebody who wants me to look the wrong way.',
                        'Một người muốn mình nhìn nhầm hướng.',
                        'Somebody who loves a game, maybe.',
                        'Có khi là người thích trò chơi.',
                    ],
                    [
                        'Somebody who knows the old theatre well.',
                        'Một người rành nhà hát cũ.',
                        'Hm. Who owns that theatre, I wonder?',
                        'Ừm. Không biết nhà hát đó của ai nhỉ?',
                    ],
                ],
            ),
            talk(
                4,
                say(
                    'tom',
                    'Hm. Candles, balloons, a big box. What day is it today, Bu?',
                    'Ừm. Nến, bóng bay, hộp lớn. Hôm nay ngày gì hả Bu?',
                ),
                [
                    [
                        "It's my birthday!",
                        'Sinh nhật mình!',
                        'Is it now? Then think about that before you shout at anybody.',
                        'Thế à? Vậy nghĩ kỹ điều đó trước khi la ai nhé.',
                    ],
                    [
                        "It's just a rainy Friday.",
                        'Chỉ là một thứ Sáu mưa thôi.',
                        'Just a rainy day? Check your calendar, detective.',
                        'Chỉ là ngày mưa? Xem lại lịch đi, thám tử.',
                    ],
                ],
            ),
        ],
        hook: [
            bu(
                'Candles... balloons... No. It can’t be. Can it?',
                'Nến... bóng bay... Không. Không thể nào. Hay là thế?',
                { bu: 'think' },
            ),
        ],
        clues: [],
    };
}

function trial(culprit: Suspect): Level {
    const blamed = BLAMED[culprit];
    const [, , clears] = DEDUCTIONS[culprit];
    const read = FOX_READS[culprit];
    const fox = (en: string, vi: string, pose: Line['pose'] = 'smirk'): Line =>
        say('fox', en, vi, { pose });
    const paper = papers(culprit).find((c) => c.who === culprit)!;
    const guilty = NAMES[culprit];
    const they = culprit === 'hoa' ? 'she' : 'he';
    const conclusion: Record<Suspect, string[]> = {
        nam: [
            'Nam must have taken the parcel,',
            'because he said',
            'he went straight to his customer,',
            'but his customer was still waiting.',
        ],
        hoa: [
            'Ms. Hoa must have taken the parcel,',
            'because she said',
            'she was at home,',
            'but she was at the noodle shop.',
        ],
        tu: [
            'Mr. Tu must have taken the parcel,',
            'because he said',
            'he was in his booth,',
            'but the booth was empty.',
        ],
    };
    return {
        n: 14,
        title: t('The Trickster Fox', 'Cáo Bẫy'),
        scene: {
            background: 'stage',
            actors: [
                {
                    who: 'nam',
                    pose: 'calm',
                    x: 0.29,
                    y: 0.84,
                    size: 0.42,
                    dim: true,
                },
                {
                    who: 'hoa',
                    pose: 'wary',
                    x: 0.45,
                    y: 0.83,
                    size: 0.4,
                    dim: true,
                },
                {
                    who: 'tu',
                    pose: 'sleepy',
                    x: 0.6,
                    y: 0.84,
                    size: 0.4,
                    dim: true,
                },
                { who: 'fox', pose: 'smirk', x: 0.76, y: 0.95, size: 0.6 },
            ],
            bu: { x: 0.2, y: 0.96, size: 0.28 },
        },
        desk: { type: 'trial' },
        intro: [
            fox(
                'Welcome, detective! I have three answers. They all look right. Only one is.',
                'Chào mừng thám tử! Ta có ba câu trả lời. Câu nào cũng có vẻ đúng. Chỉ một câu đúng.',
            ),
            bu(
                "Then I'll take your cards apart, one by one.",
                'Vậy mình sẽ lật từng lá bài của ông.',
                { bu: 'think' },
            ),
        ],
        tasks: [
            {
                id: '14-1',
                type: 'heard',
                ask: t(
                    `The Fox reads what ${guilty} said, and changes one thing. Listen, then tap the changed part.`,
                    `Cáo đọc lại lời khai của ${guilty} nhưng đổi một chi tiết. Nghe rồi chạm vào chỗ bị đổi.`,
                ),
                parts: read.parts,
                answer: read.answer,
                said: read.said,
                reply: [
                    fox(
                        'Hm! Good ears. Card number two.',
                        'Hừ! Tai thính đấy. Lá thứ hai.',
                    ),
                ],
            },
            {
                id: '14-2',
                type: 'evidence',
                ask: t(
                    'Who did it? Show the two pieces that prove it.',
                    'Ai làm? Đưa ra người đó và hai bằng chứng.',
                ),
                suspect: culprit,
                proof: [
                    { id: paper.id, title: paper.title, image: '' },
                    {
                        id: 'camera',
                        title: t('Camera, 8:12', 'Camera 8:12'),
                        image: `cam-${culprit}`,
                    },
                    {
                        id: 'note',
                        title: t('The unsigned note', 'Mẩu giấy không tên'),
                        image: 'item-card',
                    },
                    {
                        id: 'shoes',
                        title: t('Wet shoes', 'Giày ướt'),
                        image: 'item-print',
                    },
                ],
                answer: [paper.id, 'camera'],
                reply: [
                    fox(
                        `But wait. The note says it was ${NAMES[blamed]}!`,
                        `Khoan đã. Mẩu giấy nói là ${NAMES[blamed]} mà!`,
                    ),
                ],
            },
            {
                id: '14-3',
                type: 'choice',
                prompt: t(
                    `The note says it was ${NAMES[blamed]}! Answer the Fox.`,
                    `Mẩu giấy bảo là ${NAMES[blamed]}! Bác lại Cáo.`,
                ),
                options: [
                    'That person must have been there.',
                    clears.en,
                    "That person can't be there now.",
                ],
                answer: 1,
                reply: [
                    fox(
                        'My note! ...I mean, THE note. Last card!',
                        'Mẩu giấy của ta! ...ý ta là, mẩu giấy đó. Lá cuối!',
                        'laugh',
                    ),
                ],
            },
            {
                id: '14-4',
                type: 'tiles',
                ask: t(
                    'Put your conclusion together.',
                    'Ghép câu kết luận của bạn.',
                ),
                answer: conclusion[culprit],
                reply: [
                    fox(
                        'Impossible! Nobody has ever got past my third card!',
                        'Không thể nào! Chưa ai qua được lá thứ ba của ta!',
                        'lose',
                    ),
                    bu(
                        `So ${they} did take it. Now I want to hear why.`,
                        'Vậy đúng là người đó rồi. Giờ mình muốn nghe lý do.',
                        { bu: 'proud' },
                    ),
                ],
            },
        ],
        practice: [
            {
                id: '14-p1',
                type: 'heard',
                ask: t(
                    'Practice: one part of this statement was changed. Listen and tap it.',
                    'Luyện: một chỗ trong lời khai này bị đổi. Nghe rồi chạm vào.',
                ),
                ...FOX_READS[blamed],
            },
            {
                id: '14-p2',
                type: 'choice',
                prompt: t(
                    'Practice: which piece can really prove who was at the door?',
                    'Luyện: thứ nào chứng minh được ai đã ở cửa?',
                ),
                options: [
                    'A note with no name',
                    'A camera at the door at that time',
                    'Shoes that are wet on a rainy night',
                ],
                answer: 1,
            },
            {
                id: '14-p3',
                type: 'choice',
                prompt: t(
                    'Practice: Lan was with Mai all evening. So Mai ___ been at the door.',
                    'Luyện: Lan ở cùng Mai cả tối. Vậy Mai không thể đã ở cửa.',
                ),
                options: ['must have', "can't have", "can't be"],
                answer: 1,
            },
            {
                id: '14-p4',
                type: 'tiles',
                ask: t(
                    'Practice: build the conclusion.',
                    'Luyện: ghép câu kết luận.',
                ),
                answer: [
                    'Somebody must have moved the chair,',
                    'because Lan said',
                    'nobody came in,',
                    'but the door was open.',
                ],
            },
        ],
        hook: [],
        clues: [],
    };
}

/** The fourteen places for this game: levels 10, 11, 13 and 14 know the culprit. */
export function levels(culprit: Suspect): Level[] {
    return [
        first(),
        order(),
        questions(),
        faces(),
        stories(),
        notebook(),
        asked(),
        rumours(),
        complaint(),
        tenPast(culprit),
        mustHave(culprit),
        call(),
        tom(culprit),
        trial(culprit),
    ];
}

/** What flies to the board. The last three depend on the culprit. */
export function clues(culprit: Suspect): Record<ClueId, Clue> {
    const clue = (
        id: ClueId,
        en: string,
        vi: string,
        text: string,
        textVi: string,
        image: string,
    ): [ClueId, Clue] => [
        id,
        { id, title: t(en, vi), text: t(text, textVi), image },
    ];
    const paper = papers(culprit).find((c) => c.who === culprit)!;
    return Object.fromEntries([
        clue(
            'photo',
            'Delivery photo',
            'Ảnh giao hàng',
            'Delivered 8:05. Theatre lights on.',
            'Giao lúc 8:05. Nhà hát sáng đèn.',
            'photo-s',
        ),
        clue(
            'order',
            'The order',
            'Đơn hàng',
            'The box is 280 g too heavy.',
            'Hộp nặng hơn 280 g.',
            'item-parcel',
        ),
        clue(
            'nam-words',
            "Nam's words",
            'Lời Nam',
            '"At five past eight... I have to go."',
            '"Lúc 8:05... Mình phải đi."',
            'nam-nervous',
        ),
        clue(
            'faces',
            'Three suspects',
            'Ba nghi phạm',
            'All three have wet shoes.',
            'Cả ba đều ướt giày.',
            'item-print',
        ),
        clue(
            'statements',
            'Three sentences',
            'Ba câu khai',
            'Each says they did not go to the door.',
            'Ai cũng nói không ra cửa.',
            'item-slippers',
        ),
        clue(
            'card',
            'The card',
            'Lá bài',
            'It smells of a theatre.',
            'Có mùi nhà hát.',
            'item-card',
        ),
        clue(
            'hoa-question',
            'A strange question',
            'Câu hỏi lạ',
            'Ms. Hoa asked when Bu goes to bed.',
            'Cô Hoa hỏi Bu mấy giờ ngủ.',
            'hoa-wary',
        ),
        clue(
            'theatre',
            'The theatre',
            'Nhà hát',
            'Lights and music every night.',
            'Đêm nào cũng đèn và nhạc.',
            'item-torch',
        ),
        clue(
            'lan-letter',
            "Lan's letter",
            'Thư của Lan',
            'Three people, boxes and balloons.',
            'Ba người, hộp và bóng bay.',
            'tu-shy',
        ),
        clue(
            'paper',
            paper.title.en,
            paper.title.vi,
            paper.text,
            'Không khớp với lời khai.',
            'item-parcel-open',
        ),
        clue(
            'camera',
            'Camera, 8:12',
            'Camera 8:12',
            `A ${CAMERA[culprit].thing}.`,
            `Một ${CAMERA[culprit].vi}.`,
            `cam-${culprit}`,
        ),
        clue(
            'note',
            'Unsigned note',
            'Giấy không tên',
            note(culprit),
            'Ai viết mẩu này?',
            'item-card',
        ),
        clue(
            'nine',
            'The phone call',
            'Cuộc gọi',
            'Theatre, back door, by nine.',
            'Nhà hát, cửa sau, trước 9 giờ.',
            'item-umbrella',
        ),
    ]) as Record<ClueId, Clue>;
}
