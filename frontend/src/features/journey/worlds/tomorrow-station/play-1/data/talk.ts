/** Everything said in chapter 1, and the sentences to put together. From the script, word for word. */
import type { Line, Text } from '../../../../data/types';
import type { ShopId } from '../../place/town';
import { ba, bu, khang, ngan, text, thu, type Puzzle } from '../../kit/words';

export const HELPS = ['apples', 'box', 'thu', 'bus'] as const;
export type HelpId = (typeof HELPS)[number];

export const puzzles: Record<HelpId, Puzzle> = {
    apples: {
        id: 'apples',
        hears: 'ba',
        item: text('The cart is tipping', 'Xe táo đang nghiêng'),
        why: text(
            'Tell Mr. Ba what you see: soon the apples are on the ground.',
            'Báo cho chú Ba điều bạn thấy: táo sắp rơi.',
        ),
        meaning: 'Mấy quả táo kia sắp rơi!',
        end: '!',
        pieces: ['are', 'falling to', 'those apples', 'going to fall'],
        answer: ['those apples', 'are', 'going to fall'],
        because: text(
            'You see it coming: the cart is tipping. That is “be going to”.',
            'Xe đang nghiêng, nhìn là biết táo sắp rơi. Có dấu hiệu trước mắt: dùng “be going to”.',
        ),
        wrong: [
            {
                piece: 'falling to',
                line: ba('The apples are what?', 'Táo làm sao?'),
                why: text(
                    'After “are” comes “going to” and then the verb.',
                    'Sau “are” là “going to” rồi tới động từ nguyên mẫu. Không có “falling to”.',
                ),
            },
            {
                line: ba('The apples are what?', 'Táo làm sao?'),
                why: text(
                    'First what you see, then “are”, then what is coming.',
                    'Nói thứ bạn thấy trước, rồi tới “are”, rồi tới điều sắp xảy ra.',
                ),
            },
        ],
        page: 0,
    },
    box: {
        id: 'box',
        hears: 'ba',
        item: text('A heavy box of flour', 'Thùng bột nặng'),
        why: text(
            'Mr. Ba can hardly hold it. Offer to help, right now.',
            'Chú Ba ôm không nổi. Đề nghị giúp chú ngay bây giờ.',
        ),
        meaning: 'Để cháu bê thùng đó giúp chú.',
        end: '.',
        pieces: ['that box', 'I', 'carry', "I'll", 'for you'],
        answer: ["I'll", 'carry', 'that box', 'for you'],
        because: text(
            'You decide it at this moment, to help: “will”.',
            'Bạn vừa quyết định ngay lúc nói, để giúp chú: dùng “will” (I’ll).',
        ),
        wrong: [
            {
                piece: 'I',
                line: ba(
                    "Every day? That's kind, but I only need help now.",
                    'Ngày nào cũng bê á? Quý quá, mà chú chỉ cần lúc này.',
                ),
                why: text(
                    '“I carry” is something you do again and again. An offer needs “I’ll”.',
                    '“I carry” là việc làm đều đặn mỗi ngày. Đề nghị giúp thì cần “I’ll”.',
                ),
            },
            {
                why: text(
                    'Who helps, what you do, which thing, and for whom.',
                    'Thứ tự: ai giúp, làm gì, vật nào, cho ai.',
                ),
            },
        ],
        page: 1,
    },
    thu: {
        id: 'thu',
        hears: 'thu',
        item: text('A girl with a red notebook', 'Cô bạn cầm sổ đỏ'),
        why: text(
            'She looks worried. Ask about her plans for tomorrow.',
            'Trông bạn ấy lo lắng. Hỏi xem mai bạn ấy làm gì.',
        ),
        meaning: 'Mai bạn làm gì?',
        pieces: ['doing', 'do you', 'what', 'tomorrow', 'are you'],
        answer: ['what', 'are you', 'doing', 'tomorrow'],
        also: [['tomorrow', 'what', 'are you', 'doing']],
        because: text(
            'You ask about a plan that is fixed already: “are you doing”.',
            'Hỏi về kế hoạch đã định sẵn cho ngày mai: dùng “are you doing”.',
        ),
        wrong: [
            {
                piece: 'do you',
                line: thu(
                    "What do I do? I'm a student!",
                    'Mình làm nghề gì á? Mình là học sinh!',
                ),
                why: text(
                    '“What do you do?” asks about a job. For a plan you need “are you doing”.',
                    '“What do you do?” là hỏi nghề nghiệp. Hỏi kế hoạch thì dùng “are you doing”.',
                ),
            },
            {
                why: text(
                    'The question word comes first, then “are you”.',
                    'Từ để hỏi đứng đầu, rồi tới “are you”.',
                ),
            },
        ],
        page: 2,
    },
    bus: {
        id: 'bus',
        hears: 'khang',
        item: text('A ticket with a clock: 7:00', 'Tấm vé có đồng hồ: 7:00'),
        why: text(
            'He asks when the bus goes tomorrow. The ticket says it: tell him.',
            'Khách hỏi mai xe chạy lúc nào. Trên vé có ghi: trả lời giúp.',
        ),
        meaning: 'Mai xe buýt chạy lúc bảy giờ.',
        end: '.',
        pieces: ['left', 'at seven tomorrow', 'leaves', 'the bus'],
        answer: ['the bus', 'leaves', 'at seven tomorrow'],
        also: [['at seven tomorrow', 'the bus', 'leaves']],
        because: text(
            'The time is printed in a timetable: “leaves”.',
            'Giờ xe chạy theo lịch in sẵn, nên dùng hiện tại đơn: “leaves”.',
        ),
        wrong: [
            {
                piece: 'left',
                line: khang(
                    "It left? But it's tomorrow's bus!",
                    'Chạy rồi á? Xe ngày mai mà!',
                ),
                why: text(
                    '“Left” is over already. This bus goes tomorrow.',
                    '“Left” là đã chạy rồi. Xe này ngày mai mới chạy.',
                ),
            },
            {
                why: text(
                    'First the bus, then what it does, then when.',
                    'Xe trước, rồi tới nó làm gì, rồi tới lúc nào.',
                ),
            },
        ],
        page: 3,
    },
};

export const said = {
    thu: thu(
        "I'm meeting Mr. Ba at nine tomorrow. It's my first job interview!",
        'Chín giờ mai mình gặp chú Ba. Buổi phỏng vấn đầu tiên của mình!',
    ),
    khang: [
        khang(
            "Hi, I'm Khang. I work at the radio station. Thu is my sister.",
            'Chào, mình là Khang. Mình làm ở đài. Thu là em mình.',
        ),
        khang(
            'Our news is always right. But since last week, nobody has been able to understand it.',
            'Tin của đài luôn đúng. Mà từ tuần trước không ai hiểu nổi.',
        ),
    ],
    bell: khang("Wait, I'll play it again.", 'Đợi chút, mình phát lại cho.'),
    safe: ba(
        'My sign is safe! Come and have some bread.',
        'Bảng hiệu của chú an toàn rồi! Vào ăn bánh đi.',
    ),
    hook: ngan(
        'Tomorrow Thu will be late because the cows have won the swimming race.',
        'Mai Thu sẽ trễ vì mấy con bò đã thắng cuộc đua bơi.',
    ),
    late: thu("I'll be late? And... cows?", 'Mình sẽ trễ? Mà... bò?'),
    three: bu(
        "That isn't one story. That's three!",
        'Đó không phải một tin. Là ba tin!',
    ),
} as const;

export const TRAYS = [12, 20, 50] as const;
export type Tray = (typeof TRAYS)[number];
/** Minutes after midnight. */
export const TIMES = [360, 390, 420, 450, 480, 510] as const;
export const SHOWN = 450;
export const clockOf = (minutes: number) =>
    `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`;

export const NEWS = ['wind', 'bus', 'bread'] as const;
export type NewsId = (typeof NEWS)[number];
export type Setting = {
    wind: ShopId;
    bus: number;
    bread: Tray;
};
export const RIGHT: Setting = { wind: 'bakery', bus: 420, bread: 20 };

export const news: Record<
    NewsId,
    {
        line: Line;
        /** What to do when you have heard it. */
        goal: Text;
        hint: Text;
        because: Text;
        wrong: Text;
        /** What you see while the hand is pulled. */
        sees: { right: Text; wrong: Text };
    }
> = {
    wind: {
        line: ngan(
            'Tomorrow at ten, a strong wind is going to hit the square. The sign over the bakery is going to fall.',
            'Mười giờ mai gió mạnh sẽ thổi vào quảng trường. Bảng hiệu trên tiệm bánh sẽ rơi.',
        ),
        goal: text(
            'Tie the rope to the sign that is going to fall',
            'Buộc dây vào bảng hiệu sắp rơi',
        ),
        hint: text(
            'Three shops have a sign. Which one is it about?',
            'Ba tiệm đều có bảng hiệu. Tin nói về bảng nào?',
        ),
        because: text(
            '“The sign over the bakery”: the one with the loaf.',
            '“The sign over the bakery” là bảng trên tiệm bánh, tấm hình ổ bánh mì.',
        ),
        wrong: text(
            'The sign with the loaf was loose. Listen to “The sign over the …” again.',
            'Tấm rơi là tấm hình ổ bánh mì. Nghe lại chỗ “The sign over the …” xem là tiệm nào.',
        ),
        sees: {
            right: text(
                'Tomorrow at ten: the sign holds!',
                'Mười giờ mai: bảng hiệu đứng vững!',
            ),
            wrong: text(
                'Tomorrow at ten: the wrong sign is tied!',
                'Mười giờ mai: buộc nhầm bảng rồi!',
            ),
        },
    },
    bus: {
        line: ngan(
            "Tomorrow's school bus leaves at seven, not at half past seven.",
            'Xe buýt của trường ngày mai chạy lúc bảy giờ, không phải bảy rưỡi.',
        ),
        goal: text(
            'Set the clock at the bus stop to the right time',
            'Vặn đồng hồ ở trạm xe về đúng giờ',
        ),
        hint: text(
            'The clock at the bus stop says 7:30. Is that right?',
            'Đồng hồ ở trạm đang chỉ 7:30. Có đúng không?',
        ),
        because: text(
            '“Leaves at seven”: 7:00. What comes after “not” is wrong.',
            '“Leaves at seven” là 7:00. Giờ đứng sau “not” là giờ sai.',
        ),
        wrong: text(
            'The bus did not go at that time. Two times are in the news: which one comes after “not”?',
            'Xe không chạy giờ đó. Trong tin có hai giờ: giờ nào đứng sau “not”?',
        ),
        sees: {
            right: text(
                'Tomorrow at seven: everybody is on the bus!',
                'Bảy giờ mai: ai cũng lên được xe!',
            ),
            wrong: text(
                'Tomorrow at seven: the bus is leaving without them!',
                'Bảy giờ mai: xe chạy mất, học sinh đuổi theo!',
            ),
        },
    },
    bread: {
        line: ngan(
            'Mr. Ba is opening the bakery at six tomorrow, and twenty children are coming for breakfast.',
            'Chú Ba sẽ mở tiệm lúc sáu giờ, và hai mươi đứa trẻ sẽ tới ăn sáng.',
        ),
        goal: text(
            'Carry the right tray of bread to the bakery',
            'Bê đúng khay bánh tới trước tiệm bánh',
        ),
        hint: text(
            'One loaf for each child. How many are coming?',
            'Mỗi bạn nhỏ một ổ. Có bao nhiêu bạn sẽ tới?',
        ),
        because: text(
            '“Twenty children”: 20 loaves, one for each.',
            '“Twenty children” là hai mươi bạn nhỏ, nên cần 20 ổ. “Six” là giờ mở tiệm.',
        ),
        wrong: text(
            'Not one loaf for each. Which number stands before “children”?',
            'Chưa đủ mỗi bạn một ổ. Số nào đứng trước chữ “children”?',
        ),
        sees: {
            right: text(
                'Tomorrow at six: one loaf for each child!',
                'Sáu giờ mai: mỗi bạn một ổ!',
            ),
            wrong: text(
                'Tomorrow at six: that is not the right number!',
                'Sáu giờ mai: sai số bánh rồi!',
            ),
        },
    },
};

export const quest = text(
    'The news of tomorrow is cut up. Get the square ready!',
    'Tin của ngày mai bị cắt vụn. Giúp cả quảng trường chuẩn bị cho đúng!',
);
export const goals = {
    help: (n: number): Text =>
        text(
            `Help the people in the square · ${n}/4`,
            `Giúp mọi người ở quảng trường · ${n}/4`,
        ),
    who: {
        apples: text(
            'The apple cart is tipping over',
            'Xe táo của chú Ba đang nghiêng',
        ),
        box: text('Mr. Ba has a heavy box', 'Chú Ba ôm thùng nặng'),
        thu: text('Somebody looks worried', 'Có bạn trông lo lắng'),
        bus: text('Somebody waits for the bus', 'Có người đợi xe buýt'),
    } satisfies Record<HelpId, Text>,
    carry: text(
        'Carry the flour to the shelf',
        'Bê thùng bột về kệ trước tiệm',
    ),
    talk: text('Listen to Khang', 'Nghe Khang kể'),
    listen: (n: number): Text =>
        text(
            `Listen to the news at the loudspeaker · ${n}/3`,
            `Nghe tin ở cột loa · ${n}/3`,
        ),
    clock: text(
        'Pull the hand of the big clock to see tomorrow',
        'Kéo kim đồng hồ lớn để xem trước ngày mai',
    ),
    tomorrow: text('Look at tomorrow', 'Nhìn ngày mai'),
    bread: text('Come to Mr. Ba', 'Tới chỗ chú Ba'),
    hook: text('Listen to the loudspeaker', 'Nghe loa đọc'),
};
export const words = {
    help: text('Talk', 'Nói chuyện'),
    put: text('Put it down', 'Đặt xuống'),
    listen: text('Listen', 'Nghe'),
    tie: text('Tie the rope', 'Buộc dây'),
    turn: text('Turn the hands', 'Vặn kim'),
    tray: (n: number) => text(`Take ${n}`, `Lấy khay ${n}`),
    pull: text('Hold E: pull the hand', 'Giữ E: kéo kim'),
};

export const grammar = [
    {
        title: text('be going to', 'sắp, nhìn là biết'),
        note: text(
            'You see a sign of it now: Those apples are going to fall!',
            'Thấy dấu hiệu ngay trước mắt, hoặc đã định sẵn. Those apples are going to fall! (Táo sắp rơi!)',
        ),
    },
    {
        title: text("will ('ll)", 'quyết định ngay lúc nói'),
        note: text(
            "An offer, a promise, a quick decision: I'll carry that box for you.",
            'Đề nghị giúp, hứa, vừa quyết định xong. I’ll carry that box for you. (Để cháu bê cho.) Sau “will” là động từ nguyên mẫu.',
        ),
    },
    {
        title: text('am / is / are + -ing', 'đã hẹn rồi'),
        note: text(
            "It is arranged with somebody: I'm meeting Mr. Ba at nine tomorrow.",
            'Việc đã hẹn với người khác. I’m meeting Mr. Ba at nine tomorrow. (Mai chín giờ mình gặp chú Ba.)',
        ),
    },
    {
        title: text('leaves, starts, opens', 'theo lịch in sẵn'),
        note: text(
            'Timetables: The bus leaves at seven tomorrow.',
            'Giờ tàu xe, giờ học dùng hiện tại đơn, dù là ngày mai. The bus leaves at seven tomorrow.',
        ),
    },
];
/** For the coordinator who makes the voices. */
export const spoken = { said, puzzles, news };
