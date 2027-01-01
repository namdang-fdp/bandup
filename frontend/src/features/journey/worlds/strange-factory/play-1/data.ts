/** Everything that is said, written and asked while the goods are checked. */
import type { Line, Text } from '../../../data/types';
import type { Shot } from '../../../street/data/film';
import { say, t, type Ask } from '../kit/ask';
import type { Brief } from '../kit/desk';
import type { Goods } from '../kit/things';

export const quest = t(
    'Find out why everything comes out wrong',
    'Tìm xem vì sao đồ làm ra toàn bị sai',
);

/* The gate */

export const sign = {
    en: 'Boxes are received at the blue door. Visitors are asked to use the small door. The big door is only opened by the director.',
    vi: 'Hàng được nhận ở cửa xanh. Khách được mời đi cửa nhỏ. Cửa lớn chỉ giám đốc mới mở.',
};
export type DoorId = 'blue' | 'big' | 'small';
export const doors: Record<DoorId, { why: string; line?: Line }> = {
    blue: {
        line: say(
            'bolt',
            'Are you a box? Read the sign!',
            'Bạn là cái thùng hả? Đọc bảng đi!',
        ),
        why: '"Boxes are received at the blue door": cửa xanh là chỗ nhận thùng hàng. Bu không phải thùng hàng.',
    },
    big: {
        line: say(
            'bolt',
            'Are you the director? Read the sign!',
            'Bạn là giám đốc hả? Đọc bảng đi!',
        ),
        why: '"Only opened by the director": cửa lớn chỉ do giám đốc mở, nên người khác không vào được.',
    },
    small: {
        why: 'Bu là khách (visitor). "Visitors are asked to use the small door": khách được mời đi cửa nhỏ.',
    },
};

/* People */

export const said = {
    cuc: say(
        'cuc',
        'Two hundred bottles must leave at six. And look at this one!',
        'Sáu giờ phải giao hai trăm bình. Mà nhìn cái này đi!',
    ),
    until: say(
        'thoa',
        'Everything was fine until Monday.',
        'Tới thứ Hai mọi thứ vẫn ổn.',
    ),
    look: say(
        'bu',
        'I find things for a living. Can I look around?',
        'Em chuyên đi tìm mà. Em xem quanh được không?',
    ),
    labels: say(
        'thoa',
        "Start with the labels. Pull out everything that doesn't match.",
        'Bắt đầu từ nhãn nhé. Món nào không khớp thì kéo ra.',
    ),
    fine: say(
        'thoa',
        'That one is fine. Read it again!',
        'Cái đó ổn mà. Đọc lại đi!',
    ),
    sheet: say(
        'bu',
        'The robot is packed by the box? It should be the other way round!',
        'Robot được cái hộp đóng gói? Phải ngược lại chứ!',
    ),
    bolt: say(
        'thoa',
        "That's Bolt. After ten, nobody is allowed to touch the machines.",
        'Bolt đó. Sau mười giờ không ai được đụng vào máy.',
    ),
};
export const sheet = {
    en: 'The robot is packed by the box.',
    vi: 'Con robot được cái hộp đóng gói.',
};

/* The belt */

export type Item = {
    id: Goods;
    label: string;
    vi: string;
    /** It is what the label says: let it go. */
    fine: boolean;
    why: string;
};
export const items: readonly Item[] = [
    {
        id: 'bottleBlue',
        label: 'This bottle is closed with a red lid.',
        vi: 'Bình này được đậy bằng nắp đỏ.',
        fine: false,
        why: 'Nhãn nói nắp đỏ (a red lid), mà cái nắp này màu xanh. Không khớp thì kéo ra.',
    },
    {
        id: 'fan',
        label: 'This fan is carried by its handle.',
        vi: 'Quạt này được xách bằng tay cầm.',
        fine: true,
        why: 'Quạt có tay cầm (handle) đỏ ở trên để xách. Khớp với nhãn thì để nó đi.',
    },
    {
        id: 'sandals',
        label: 'These sandals are sold in pairs: one left, one right.',
        vi: 'Dép này bán theo đôi: một trái, một phải.',
        fine: false,
        why: 'Nhãn nói một trái, một phải. Trên băng là hai chiếc trái: cả hai đều có chữ L (left).',
    },
    {
        id: 'chair',
        label: 'This chair is held up by four legs.',
        vi: 'Ghế này được đỡ bằng bốn chân.',
        fine: false,
        why: 'Nhãn nói bốn chân (four legs). Ghế này chỉ có ba chân nên đứng nghiêng.',
    },
    {
        id: 'box',
        label: 'This box was tied with string.',
        vi: 'Hộp này đã được buộc dây.',
        fine: true,
        why: 'Hộp có dây (string) đỏ buộc quanh, đúng như nhãn. Để nó đi.',
    },
    {
        id: 'potOnLid',
        label: 'The pot is covered by the lid.',
        vi: 'Cái nồi được cái nắp đậy lên.',
        fine: false,
        why: '"Covered by the lid": nắp phải ở trên nồi. Ở đây nồi lại nằm đè lên nắp.',
    },
    {
        id: 'lamp',
        label: 'This lamp was packed without a bulb.',
        vi: 'Đèn này được đóng gói không kèm bóng.',
        fine: true,
        why: '"Without a bulb" là không kèm bóng. Đui đèn trống, vậy là đúng nhãn.',
    },
    {
        id: 'umbrella',
        label: 'This umbrella was made without holes.',
        vi: 'Chiếc ô này được làm không có lỗ nào.',
        fine: false,
        why: '"Without holes" là không có lỗ. Chiếc ô này thủng khắp nơi.',
    },
];
export const WRONG = items.filter(({ fine }) => !fine).length;
export const itemOf = (id: Goods) => items.find((item) => item.id === id)!;

/* Four reports */

export const reports: readonly Ask[] = [
    {
        id: 'lids',
        to: 'thoa',
        item: t('Arm 1 · the blue lid', 'Cánh tay 1 · cái nắp xanh'),
        why: t(
            'The label says red. Tell the machine room what happened to the lids.',
            'Nhãn ghi nắp đỏ. Báo phòng máy: mấy cái nắp đã bị làm sao?',
        ),
        pieces: ['painted', 'blue', 'the lids', 'were painted'],
        answer: ['the lids', 'were painted', 'blue'],
        end: '.',
        meaning: 'Mấy cái nắp đã bị sơn màu xanh.',
        right: 'Nắp không tự sơn, nó bị sơn. Chuyện đã xảy ra, nhiều cái nắp: "were" + V3 (painted).',
        order: 'Nói thứ tự: cái gì, đã bị làm sao, rồi thành màu gì.',
        slips: [
            {
                when: 'painted',
                line: say(
                    'thoa',
                    "The lids painted something? Lids can't paint!",
                    'Nắp mà đi sơn á? Nắp đâu biết sơn!',
                ),
                why: '"The lids painted" nghĩa là nắp đi sơn cái khác. Nắp bị sơn thì cần "were" đứng trước "painted".',
            },
        ],
        page: 1,
    },
    {
        id: 'sandals',
        to: 'thoa',
        item: t('Arm 2 · two left shoes', 'Cánh tay 2 · hai chiếc dép trái'),
        why: t(
            'There is no right sandal anywhere. Say what happened to them.',
            'Không có chiếc dép phải nào. Báo xem dép phải đã bị làm sao.',
        ),
        pieces: ['were', 'forgot', 'the right sandals', 'forgotten'],
        answer: ['the right sandals', 'were', 'forgotten'],
        end: '.',
        meaning: 'Dép bên phải đã bị bỏ quên.',
        right: 'Dép bị người ta quên, nên là "were" + V3. Forget, forgot, forgotten: V3 là "forgotten".',
        order: 'Bắt đầu bằng món đồ, rồi "were", rồi V3.',
        slips: [
            {
                when: 'forgot',
                line: say(
                    'thoa',
                    "What did they forget? They're shoes!",
                    'Nó quên cái gì? Nó là dép mà!',
                ),
                why: '"Forgot" là quá khứ: dép tự quên. Dép bị quên thì dùng "were" + V3: "forgotten".',
            },
        ],
        page: 1,
    },
    {
        id: 'pot',
        to: 'thoa',
        item: t('Arm 3 · the pot', 'Cánh tay 3 · cái nồi'),
        why: t(
            'The pot sits on its lid. Say where this arm left it.',
            'Nồi nằm trên nắp. Báo xem cái nồi đã bị đặt ở đâu.',
        ),
        pieces: ['on top of the lid', 'put', 'the pot', 'was put'],
        answer: ['the pot', 'was put', 'on top of the lid'],
        end: '.',
        meaning: 'Cái nồi đã bị đặt lên trên cái nắp.',
        right: 'Một cái nồi, bị đặt: "was" + V3. Put không đổi dạng: put, put, put.',
        order: 'Cái gì, đã bị đặt, rồi mới tới chỗ đặt.',
        slips: [
            {
                when: 'put',
                line: say(
                    'thoa',
                    'The pot put what on top of the lid?',
                    'Cái nồi đặt cái gì lên nắp?',
                ),
                why: '"The pot put" là cái nồi đi đặt thứ khác. Nồi bị đặt thì phải có "was": "was put".',
            },
        ],
        page: 1,
    },
    {
        id: 'paper',
        to: 'thoa',
        item: t('Arm 4 · its instructions', 'Cánh tay 4 · tờ hướng dẫn'),
        why: t(
            'The arms only do what is on the paper, and all was fine until Monday. What happened to it?',
            'Cánh tay chỉ làm theo giấy, mà tới thứ Hai mọi thứ vẫn ổn. Vậy tờ giấy đã bị làm sao?',
        ),
        pieces: [
            'on Monday',
            'changed them',
            'were changed',
            'the instructions',
        ],
        answer: ['the instructions', 'were changed', 'on Monday'],
        also: [['on Monday', 'the instructions', 'were changed']],
        end: '.',
        meaning: 'Hướng dẫn đã bị sửa hôm thứ Hai.',
        right: 'Chưa biết ai sửa, nên câu bị động rất hợp: "were" + V3, không cần nói người làm.',
        order: 'Cái gì, đã bị làm sao, rồi tới lúc nào. "On Monday" cũng có thể đứng đầu.',
        slips: [
            {
                when: 'changed them',
                line: say(
                    'thoa',
                    "Changed who? The paper can't change anybody.",
                    'Đổi ai? Tờ giấy làm gì đổi được ai.',
                ),
                why: '"Changed them" là tờ giấy đi đổi người khác. Tờ giấy bị đổi: "were changed".',
            },
        ],
        page: 1,
    },
];

/* What to do, and why */

export const briefs = {
    gate: {
        title: t('Get into the factory', 'Vào được nhà máy'),
        why: t(
            'The wheel on the gate is the one on the ticket, and everybody inside is shouting. Bu wants to ask what is going on.',
            'Bánh răng trên cổng giống hệt trên mảnh vé, mà bên trong ai cũng la. Bu muốn vào hỏi chuyện.',
        ),
        steps: [
            t(
                'Read the sign over the gate. It is only in English.',
                'Đọc tấm bảng ở cổng. Bảng chỉ có tiếng Anh.',
            ),
            t(
                'There are three doors. Which one is for visitors?',
                'Có ba cái cửa. Cửa nào dành cho khách?',
            ),
            t('Walk to that door and press E.', 'Đi tới cửa đó rồi bấm E.'),
        ],
    },
    belt: {
        title: t('Check the goods', 'Kiểm hàng'),
        found: t(
            'Since Monday the factory makes everything wrong, and the bottles must leave at six.',
            'Từ thứ Hai nhà máy làm gì cũng sai, mà sáu giờ sáng phải giao bình.',
        ),
        why: t(
            'The wrong things show which machines went crazy.',
            'Nhìn những món sai, Bu sẽ biết máy nào bị loạn.',
        ),
        steps: [
            t(
                'Read the label at the top, then look at the thing on the belt.',
                'Đọc nhãn ở phía trên, rồi nhìn món đồ trên băng chuyền.',
            ),
            t(
                'It does not match the label? Stand next to it and press E to pull it out.',
                'Không khớp nhãn? Đứng cạnh nó và bấm E để kéo ra.',
            ),
            t(
                'It matches? Let it go by. The first one waits for you.',
                'Khớp nhãn? Cứ để nó chạy qua. Món đầu tiên sẽ dừng lại chờ bạn.',
            ),
        ],
    },
    report: {
        title: t('Stop the four arms', 'Tắt bốn cánh tay máy'),
        found: t(
            'Five things are wrong, and four arms made them. They are still at it!',
            'Năm món sai, do bốn cánh tay máy này làm. Và chúng vẫn đang làm tiếp!',
        ),
        why: t(
            'The machine room stops an arm only when it hears what went wrong.',
            'Phòng máy chỉ tắt một cánh tay khi nghe báo đúng chuyện đã xảy ra.',
        ),
        steps: [
            t(
                'Go to the arm with the arrow and press E to report.',
                'Tới cánh tay có mũi tên, bấm E để báo lỗi.',
            ),
            t(
                'Say what happened to the thing: it did not do it by itself.',
                'Nói món đồ đã bị làm sao. Nó không tự làm chuyện đó.',
            ),
            t(
                'Pick the pieces with the number keys, then press Enter.',
                'Chọn mảnh bằng phím số, rồi bấm Enter.',
            ),
        ],
    },
} satisfies Record<string, Brief>;

export const goals = {
    gate: t(
        'Read the sign, find the door for visitors',
        'Đọc bảng, tìm cửa cho khách',
    ),
    cuc: t('Find who is in charge', 'Tìm người phụ trách'),
    thoa: t('Ask Ms. Thoa what happened', 'Hỏi cô Thoa chuyện gì đã xảy ra'),
    sheet: t(
        'Take the paper out of the last arm',
        'Lấy tờ hướng dẫn trong cánh tay cuối',
    ),
} satisfies Record<string, Text>;

export const nudges = {
    gate: say(
        'bu',
        'I am a visitor. Where do visitors go?',
        'Mình là khách. Khách đi cửa nào nhỉ?',
    ),
    belt: say(
        'bu',
        'First the label, then the thing.',
        'Đọc nhãn trước, rồi nhìn món đồ.',
    ),
};

export const grammar = [
    {
        title: t('is / are + V3', 'được làm, bị làm (bây giờ, luôn luôn)'),
        note: t(
            'The bottle is closed with a red lid.',
            'Cái bình không tự đậy. Nó được đậy: is + V3.',
        ),
    },
    {
        title: t('was / were + V3', 'đã được làm, đã bị làm'),
        note: t(
            'The lids were painted blue. The pot was put on the lid.',
            'Một cái: was. Nhiều cái: were. Sau đó là V3.',
        ),
    },
    {
        title: t('by ...', 'ai làm?'),
        note: t(
            'The box is packed by the robot. = The robot packs the box.',
            'Người làm đứng sau "by". Không biết ai làm thì bỏ luôn.',
        ),
    },
];
export const tip = t(
    'E pulls things off the belt. Read the label first.',
    'E để kéo đồ khỏi băng chuyền. Nhớ đọc nhãn trước.',
);

/* Before it begins */

const bu = (en: string, vi: string) => say('bu', en, vi);
export const film: readonly Shot[] = [
    {
        picture: 'strange-factory/film-1',
        seconds: 8,
        move: [
            [40, 46, 1.06],
            [60, 60, 1.24],
        ],
        front: [],
        lamps: [
            [63, 42, 15],
            [30, 7, 9],
        ],
        bu: { x: 0.33, y: 0.85, height: 0.34 },
        lines: [
            {
                at: 0.9,
                line: bu(
                    'Six pieces now. And this one has a wheel with teeth.',
                    'Sáu mảnh rồi. Mảnh này có cái bánh xe có răng.',
                ),
                bu: 'think',
            },
        ],
        rain: 0,
        noises: [{ at: 0.05, name: 'music' }],
    },
    {
        picture: 'strange-factory/film-2',
        seconds: 7.5,
        move: [
            [52, 56, 1.3],
            [50, 50, 1.04],
        ],
        front: [],
        lamps: [
            [33, 34, 12],
            [70, 34, 12],
            [48, 20, 12],
        ],
        bu: { x: 0.5, y: 0.84, height: 0.3 },
        lines: [
            {
                at: 0.8,
                line: bu(
                    'The same wheel! But why is everybody shouting?',
                    'Đúng bánh xe này! Mà sao ai cũng la lối vậy?',
                ),
                bu: 'surprise',
            },
        ],
        rain: 0,
        noises: [{ at: 0.3, name: 'siren' }],
    },
    {
        picture: 'strange-factory/film-3',
        seconds: 7,
        move: [
            [40, 72, 1.3],
            [60, 64, 1.12],
        ],
        front: [],
        lamps: [[78, 48, 14]],
        bu: { x: 0.5, y: 0.84, height: 0.32 },
        lines: [
            {
                at: 0.9,
                line: bu(
                    'Two left shoes? Who made these?',
                    'Hai chiếc trái? Ai làm mấy cái này vậy?',
                ),
                bu: 'confused',
            },
        ],
        rain: 0,
        noises: [{ at: 0.2, name: 'pop' }],
    },
    {
        picture: 'strange-factory/film-4',
        seconds: 11,
        move: [
            [70, 40, 1.35],
            [52, 52, 1.03],
        ],
        front: [],
        lamps: [
            [88, 32, 12],
            [64, 46, 10],
        ],
        bu: { x: 0.46, y: 0.84, height: 0.34 },
        lines: [
            {
                at: 0.9,
                line: bu(
                    'The truck leaves at six in the morning. Will you help me fix this place?',
                    'Sáu giờ sáng xe chạy. Bạn giúp mình sửa chỗ này nhé?',
                ),
                bu: 'hold',
            },
        ],
        rain: 0,
        noises: [{ at: 6.8, name: 'clank' }],
        title: 7,
    },
];
