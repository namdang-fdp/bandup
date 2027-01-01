/** Everything that Reword says, prints and asks in its own hall. */
import type { Exercise } from '../../../data/lesson';
import type { Line, Text } from '../../../data/types';
import type { Shot } from '../../../street/data/film';
import { say, t, type Ask } from '../kit/ask';
import type { Brief } from '../kit/desk';
import { lesson as one } from '../lesson-1';
import { lesson as two } from '../lesson-2';
import { lesson as three } from '../lesson-3';
import { lesson as four } from '../lesson-4';

export const quest = t(
    'Win two hundred labels back before six',
    'Giành lại hai trăm cái nhãn trước sáu giờ',
);
export type Round = 1 | 2 | 3 | 4;
export type Lane = 0 | 1 | 2;

/* 1: the same or not */

export type Pair = { one: Text; two: Text; same: boolean; why: string };
export const pairs: readonly Pair[] = [
    {
        one: t('The bottle is lifted by the arm.', 'Bình được cánh tay nâng.'),
        two: t('The arm lifts the bottle.', 'Cánh tay nâng bình.'),
        same: true,
        why: 'Ai nâng? Câu nào cũng là cánh tay nâng, cái bình được nâng. Cùng ý.',
    },
    {
        one: t('Vinh had the roll changed.', 'Vinh cho thay cuộn giấy.'),
        two: t('Vinh changed the roll himself.', 'Vinh tự thay cuộn giấy.'),
        same: false,
        why: 'Ai thay? "Had the roll changed" là nhờ người khác, "himself" là tự tay làm. Khác ý.',
    },
    {
        one: t('Somebody has cleaned the floor.', 'Có người lau sàn rồi.'),
        two: t('The floor has been cleaned.', 'Sàn được lau rồi.'),
        same: true,
        why: 'Đã làm chưa? Cả hai đều là sàn đã lau xong. Câu sau chỉ không nói ai lau. Cùng ý.',
    },
    {
        one: t(
            'The lids were painted before they were tested.',
            'Nắp được sơn trước khi thử.',
        ),
        two: t(
            'The lids were tested before they were painted.',
            'Nắp được thử trước khi sơn.',
        ),
        same: false,
        why: 'Việc nào trước? Câu đầu sơn trước, câu sau thử trước. Cùng mấy từ đó mà khác ý.',
    },
];

/* 2: words for words */

export type Swap = {
    /** Around the part that lights up. */
    label: readonly [before: string, part: string, after: string];
    vi: string;
    boxes: readonly [string, string, string];
    answer: Lane;
    why: string;
};
export const swaps: readonly Swap[] = [
    {
        label: ['This bottle ', 'was designed', ' by Ms. Thoa.'],
        vi: 'Cái bình này do cô Thoa thiết kế.',
        boxes: ['was bought', 'was planned and drawn', 'was broken'],
        answer: 1,
        why: 'Design là nghĩ ra và vẽ ra trước khi làm: "was planned and drawn". Bought là mua, broken là làm vỡ.',
    },
    {
        label: ['Putting this in the oven ', 'is not allowed', '.'],
        vi: 'Không được phép cho cái này vào lò.',
        boxes: ['is against the rules', 'is not necessary', 'is not expensive'],
        answer: 0,
        why: 'Not allowed là không được phép, tức là trái quy định: "against the rules". Not necessary chỉ là không cần.',
    },
    {
        label: ['The handle can ', 'be removed', '.'],
        vi: 'Tay cầm tháo ra được.',
        boxes: ['be turned on', 'be put on', 'be taken off'],
        answer: 2,
        why: 'Remove là tháo ra, lấy ra: "take off". Put on là lắp vào, turn on là bật lên.',
    },
];

/* 3: put it together again */

const base = { to: 'reword', end: '.' } as const;
export const asks: readonly (Ask & { says: Line })[] = [
    {
        ...base,
        id: 'collect',
        says: say(
            'reword',
            'They will collect the bottles at six.',
            'Họ sẽ tới lấy bình lúc sáu giờ.',
        ),
        item: t('Label 1', 'Nhãn 1'),
        why: t(
            'The same idea: begin with the bottles.',
            'Cùng ý đó: bắt đầu bằng mấy cái bình.',
        ),
        pieces: ['collecting', 'at six', 'will be', 'the bottles', 'collected'],
        answer: ['the bottles', 'will be', 'collected', 'at six'],
        also: [['at six', 'the bottles', 'will be', 'collected']],
        meaning: 'Các bình sẽ được lấy lúc sáu giờ.',
        right: 'Bình được lấy, chuyện sắp tới: will be + V3. Giờ giấc vẫn giữ nguyên.',
        order: 'Cái gì, rồi "will be" + V3, rồi lúc nào. "At six" cũng có thể đứng đầu.',
        slips: [
            {
                when: 'collecting',
                quiet: true,
                why: '"Will be collecting" là mấy cái bình đi lấy thứ khác. Bình được lấy thì dùng V3: collected.',
            },
        ],
        page: 0,
    },
    {
        ...base,
        id: 'bike',
        says: say(
            'reword',
            "A mechanic repaired Ms. Thoa's motorbike for her.",
            'Thợ sửa xe máy cho cô Thoa.',
        ),
        item: t('Label 2', 'Nhãn 2'),
        why: t(
            'The same idea: begin with Ms. Thoa. She did not do it herself.',
            'Cùng ý đó: bắt đầu bằng cô Thoa. Cô không tự sửa.',
        ),
        pieces: ['repairing', 'had her motorbike', 'Ms. Thoa', 'repaired'],
        answer: ['Ms. Thoa', 'had her motorbike', 'repaired'],
        meaning: 'Cô Thoa đem xe máy đi sửa.',
        right: 'Thợ sửa cho cô Thoa, nên là had + món đồ + V3: nhờ người khác làm.',
        order: 'Ai nhờ, rồi "had" + món đồ, rồi V3.',
        slips: [
            {
                when: 'repairing',
                quiet: true,
                why: 'Sau "had her motorbike" cần V3: xe được sửa, không phải xe đi sửa. Dùng "repaired".',
            },
        ],
        page: 1,
    },
    {
        ...base,
        id: 'fire',
        says: say(
            'reword',
            'You must keep this bottle away from fire.',
            'Phải để bình này xa lửa.',
        ),
        item: t('Label 3', 'Nhãn 3'),
        why: t(
            'The same idea: begin with this bottle.',
            'Cùng ý đó: bắt đầu bằng cái bình này.',
        ),
        pieces: ['kept', 'this bottle', 'keeping', 'away from fire', 'must be'],
        answer: ['this bottle', 'must be', 'kept', 'away from fire'],
        meaning: 'Cái bình này phải được để xa lửa.',
        right: 'Bình phải được để xa lửa: must be + V3. Keep, kept, kept.',
        order: 'Cái gì, rồi "must be" + V3, rồi để ở đâu.',
        slips: [
            {
                when: 'keeping',
                quiet: true,
                why: 'Cái bình được để, nó không tự để thứ khác. Sau "must be" dùng V3: kept.',
            },
        ],
        page: 0,
    },
];

/* 4: the last label */

export const order = {
    en: 'Two hundred bottles were ordered by Suối Mây School. The school is on a mountain, and the classrooms are very cold in winter. Each bottle has to be filled by the teachers before the first lesson, so the lids must be easy to open. The bottles should be packed in small boxes because they will be carried up the mountain by hand. They have already been paid for by the parents.',
    vi: 'Trường Suối Mây đặt hai trăm bình. Trường ở trên núi, mùa đông phòng học rất lạnh. Thầy cô phải đổ đầy từng bình trước tiết đầu, nên nắp phải dễ mở. Bình nên được đóng trong hộp nhỏ vì sẽ được mang lên núi bằng tay. Phụ huynh đã trả tiền rồi.',
};
export type SheetId = 'late' | 'right' | 'truck';
export type Sheet = {
    id: SheetId;
    en: string;
    vi: string;
    right: boolean;
    /** What is not in the order: it glows red. */
    bad: readonly string[];
    why: string;
};
export const sheets: readonly Sheet[] = [
    {
        id: 'late',
        en: 'The parents will pay for the bottles later. Teachers will fill them every morning, and people will carry the small boxes up the mountain.',
        vi: 'Phụ huynh sẽ trả tiền sau. Thầy cô sẽ đổ đầy mỗi sáng, và người ta sẽ mang các hộp nhỏ lên núi.',
        right: false,
        bad: ['will pay for the bottles later'],
        why: 'Đơn ghi "They have already been paid for": phụ huynh đã trả tiền rồi, không phải trả sau.',
    },
    {
        id: 'right',
        en: 'The parents have paid for the bottles. Teachers will fill them every morning, and people will carry the small boxes up the mountain.',
        vi: 'Phụ huynh đã trả tiền. Thầy cô sẽ đổ đầy mỗi sáng, và người ta sẽ mang các hộp nhỏ lên núi.',
        right: true,
        bad: [],
        why: 'Ai làm gì đều giữ nguyên: phụ huynh đã trả, thầy cô đổ nước, người ta mang hộp nhỏ lên bằng tay.',
    },
    {
        id: 'truck',
        en: 'The parents have paid for the bottles. Students will fill them every morning, and a truck will carry the big boxes up the mountain.',
        vi: 'Phụ huynh đã trả tiền. Học sinh sẽ đổ đầy mỗi sáng, và xe tải sẽ chở các hộp to lên núi.',
        right: false,
        bad: ['Students', 'a truck', 'the big boxes'],
        why: 'Đơn ghi thầy cô đổ nước (by the teachers), mang lên bằng tay (by hand), trong hộp nhỏ (small boxes).',
    },
];
export const promise: Ask = {
    id: 'promise',
    to: 'reword',
    end: '.',
    item: t('To Reword', 'Nói với Máy Đổi Lời'),
    why: t(
        'It only wants to be read. Tell it what will happen to its labels.',
        'Nó chỉ muốn được đọc. Nói cho nó biết nhãn của nó sẽ được làm gì.',
    ),
    pieces: [
        'will read',
        'by two hundred children',
        'your labels',
        'will be read',
    ],
    answer: ['your labels', 'will be read', 'by two hundred children'],
    meaning: 'Nhãn của bạn sẽ được hai trăm đứa trẻ đọc.',
    right: 'Nhãn được đọc (will be read), người đọc đứng sau "by": hai trăm đứa trẻ.',
    order: 'Cái được đọc, rồi "will be read", rồi ai đọc.',
    slips: [
        {
            when: 'will read',
            line: say(
                'reword',
                'My labels will read children?',
                'Nhãn của tôi đọc trẻ con á?',
            ),
            why: '"Your labels will read" là nhãn đi đọc. Nhãn được đọc thì cần "be": "will be read".',
        },
    ],
    page: 0,
};

/* What is said */

export const said = {
    game: say(
        'reword',
        "Same idea, different words! That's my game.",
        'Cùng ý, khác lời! Đó là trò của tôi.',
    ),
    packed: say(
        'reword',
        'You have been packed. Try again?',
        'Bạn đã được đóng gói. Thử lại không?',
    ),
    thanks: say(
        'cuc',
        'From today, all our labels will be written by you. Thank you, old friend.',
        'Từ hôm nay mọi cái nhãn sẽ do bạn viết. Cảm ơn bạn già.',
    ),
    thanked: say(
        'reword',
        'I have been thanked. Print that!',
        'Tôi được cảm ơn rồi. In câu đó ra!',
    ),
    left: say(
        'reword',
        "This was left in me by a traveller, on the day I was built. 'It will be asked for one day,' they said.",
        'Cái này được một người khách để lại trong tôi vào ngày tôi được dựng. Họ nói: "Một ngày nào đó sẽ có người hỏi."',
    ),
    same: say(
        'bu',
        'The same traveller? How did they know?',
        'Vẫn người khách đó? Sao họ biết được?',
    ),
    // The old radio of Bolt, with a voice that Bu does not know yet
    radio: say(
        'ngan',
        'Good morning. Here is the news for... tomorrow.',
        'Chào buổi sáng. Sau đây là tin của... ngày mai.',
    ),
};

/* What to do, and why */

export const briefs: Record<Round, Brief> = {
    1: {
        title: t('Round 1: the same or not?', 'Hiệp 1: Cùng hay khác?'),
        found: t(
            'Reword changed two hundred labels. It changes them back only for somebody who beats it at words.',
            'Máy Đổi Lời đã đổi hai trăm nhãn. Nó chỉ chịu đổi lại nếu có người thắng nó về chữ nghĩa.',
        ),
        why: t(
            'Who can tell the same idea from a different one is not fooled by it.',
            'Ai phân biệt được cùng ý với khác ý thì không bị nó lừa.',
        ),
        steps: [
            t(
                'Read the two sentences at the top.',
                'Đọc hai câu ở trên màn hình.',
            ),
            t(
                'A to the belt with =, D to the belt with ≠. E says you are sure.',
                'A sang băng dấu =, D sang băng dấu ≠. Chắc rồi thì bấm E.',
            ),
            t(
                'A lamp flickers before a box comes: change the belt, or jump with Space.',
                'Đèn nháy là thùng sắp tới: đổi băng, hoặc nhảy bằng Space.',
            ),
            t(
                'A box or a wrong answer costs a shield. You have three.',
                'Trúng thùng hoặc trả lời sai thì mất một khiên. Bạn có ba khiên.',
            ),
        ],
    },
    2: {
        title: t('Round 2: words for words', 'Hiệp 2: Từ thay từ'),
        found: t(
            'You can hear what is the same. Reword is getting nervous.',
            'Bạn nhận ra cùng ý rồi. Máy Đổi Lời bắt đầu lo.',
        ),
        why: t(
            'A good label can use other words, if they mean the same.',
            'Nhãn tốt có thể dùng từ khác, miễn là cùng nghĩa.',
        ),
        steps: [
            t(
                'One part of the label lights up.',
                'Một cụm trên nhãn sáng lên.',
            ),
            t(
                'Three boxes come, each with other words.',
                'Ba cái thùng trôi tới, mỗi thùng mang một cụm khác.',
            ),
            t(
                'Be on the belt of the one that means the same when it arrives.',
                'Đứng ở băng có thùng cùng nghĩa khi nó tới nơi.',
            ),
        ],
    },
    3: {
        title: t('Round 3: put the label together', 'Hiệp 3: Ghép lại nhãn'),
        found: t('You know its words now.', 'Giờ bạn đã thuộc mấy từ của nó.'),
        why: t(
            'Now you write the labels: the same idea, but in your own order.',
            'Giờ tới lượt bạn viết nhãn: cùng ý, nhưng theo cách của mình.',
        ),
        steps: [
            t(
                'Reword reads a sentence. Put together one that means the same.',
                'Máy đọc một câu. Ghép một câu cùng ý.',
            ),
            t(
                'The number keys pick, Enter sends. A, D and Space still work.',
                'Phím số để chọn, Enter để gửi. A, D và Space vẫn dùng được.',
            ),
            t(
                'A box comes every few seconds. Watch the lamps!',
                'Cứ vài giây có một cái thùng. Để ý mấy cái đèn!',
            ),
        ],
    },
    4: {
        title: t('Round 4: the last label', 'Hiệp 4: Nhãn cuối'),
        found: t(
            'Only one label is left: the one for the school.',
            'Chỉ còn một cái nhãn: nhãn cho ngôi trường.',
        ),
        why: t(
            'It has to keep everything that the order says.',
            'Nó phải giữ đúng mọi điều trong đơn hàng.',
        ),
        steps: [
            t(
                'Read the order of the school. Nothing hurries you, and no boxes come.',
                'Đọc đơn hàng của trường. Không tính giờ, không có thùng nào.',
            ),
            t(
                'Three labels fly around the hall. Go near one to read it.',
                'Ba tờ nhãn bay quanh phòng. Tới gần để đọc.',
            ),
            t(
                'Catch the one that keeps the whole order, and bring it to the machine.',
                'Bắt tờ giữ đúng ý cả đoạn, rồi dán vào máy.',
            ),
        ],
    },
};
export const hitWhy =
    'Trúng thùng rồi! Đèn ở đầu băng nháy trước khi thùng tới: đổi băng hoặc nhảy bằng Space.';
export const lateWhy =
    'Hết giờ nên mất một khiên. Cứ ghép tiếp, giờ không tính giờ nữa.';

/* After losing: three questions of the lessons, for just that round */

const from = (...ids: string[]): Exercise[] =>
    ids.map((id) =>
        [one, two, three, four]
            .flatMap(({ exercises }) => exercises)
            .find((each) => each.id === id)!,
    );
export const practice: Record<Round, readonly Exercise[]> = {
    1: from('f4-1', 'f4-5b', 'f3-2'),
    2: from('f4-4a', 'f4-6', 'f1-6b'),
    3: from('f2-5', 'f3-5', 'f4-3'),
    4: from('f2-3', 'f2-6', 'f4-6'),
};

export const grammar = [
    {
        title: t('will be, must be + V3', 'sẽ được, phải được'),
        note: t(
            'The bottles will be collected. It must be kept away from fire.',
            'Sau will, must: be + V3.',
        ),
    },
    {
        title: t('had + thing + V3', 'nhờ người khác làm'),
        note: t(
            'Ms. Thoa had her motorbike repaired.',
            'Cô Thoa không tự sửa: thợ sửa cho cô.',
        ),
    },
    {
        title: t('the same idea', 'cùng ý, khác lời'),
        note: t(
            'Who does it? What is done? When? These three must stay the same.',
            'Ai làm? Làm gì? Lúc nào? Ba điều này không được đổi.',
        ),
    },
];
export const nudges: Partial<Record<Round, Line>> = {
    4: say(
        'bu',
        'Who pays, who fills, who carries? I check one after the other.',
        'Ai trả tiền, ai đổ nước, ai mang đi? Mình xét từng điều một.',
    ),
};
export const tip = t(
    'A, D: change the belt. Space: jump. A lamp flickers before a box comes.',
    'A, D: đổi băng. Space: nhảy. Đèn nháy trước khi thùng tới.',
);

export const film: readonly Shot[] = [
    {
        picture: 'strange-factory/boss',
        seconds: 8.5,
        move: [
            [50, 76, 1.5],
            [50, 46, 1.03],
        ],
        front: [],
        lamps: [
            [45, 47, 8],
            [65, 47, 8],
            [5, 60, 10],
            [97, 66, 10],
        ],
        bu: { x: 0.5, y: 0.84, height: 0.28 },
        lines: [{ at: 1.1, line: said.game, bu: 'surprise' }],
        rain: 0,
        noises: [
            { at: 0.1, name: 'honk' },
            { at: 0.6, name: 'print' },
            { at: 4.6, name: 'clank' },
        ],
        title: 5,
    },
];
