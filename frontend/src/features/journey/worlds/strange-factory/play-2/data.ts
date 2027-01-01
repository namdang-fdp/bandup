/** Everything that is said, written and asked in the workshop. */
import type { Line, Text } from '../../../data/types';
import { say, t, type Ask } from '../kit/ask';
import type { Brief } from '../kit/desk';
import type { StationId } from '../kit/stations';
import type { PostId } from './map';
import type { FaultId } from './state';

export const quest = t(
    'Find out who changes the instructions',
    'Tìm xem ai sửa các tờ hướng dẫn',
);

/** Which machine each sentence is about, so a mistake can point at it. */
export const plan = {
    en: 'First, the bottle is shaped. It must be cooled before it is painted. The bottle is tested with hot water after it has been painted. The lid is added when the test has been passed. Finally, the bottle is wrapped in paper and put in a box.',
    vi: 'Đầu tiên, bình được tạo hình. Nó phải được làm nguội trước khi sơn. Bình được thử bằng nước nóng sau khi đã sơn xong. Nắp được lắp khi đã qua bài thử. Cuối cùng, bình được gói giấy và cho vào hộp.',
};
/** What you read on a half before you have both. */
export const halves = {
    east: 'First, the bottle is shaped. It must be cooled before it is painted. The bottle is tested with hot water...',
    west: '...after it has been painted. The lid is added when the test has been passed. Finally, the bottle is wrapped in paper and put in a box.',
};
export const names: Record<StationId, Text> = {
    shape: t('SHAPE', 'tạo hình'),
    cool: t('COOL', 'làm nguội'),
    paint: t('PAINT', 'sơn'),
    test: t('TEST', 'thử nước nóng'),
    lid: t('LID', 'lắp nắp'),
    wrap: t('WRAP', 'gói'),
};
export const faults: Record<FaultId, string> = {
    lump: '"First, the bottle is shaped": máy tạo hình phải đứng đầu. Chưa tạo hình thì chỉ có một cục nhựa lăn qua các máy.',
    bubbles:
        '"It must be cooled before it is painted": làm nguội trước, sơn sau. Bình còn nóng nên sơn sủi bọt.',
    washed: '"Tested after it has been painted": phải sơn xong rồi mới thử. Thử trước thì nước nóng làm trôi lớp bột, sơn không bám.',
    splash: '"The lid is added when the test has been passed": thử xong mới lắp nắp. Lắp sớm thì nước bắn ngược vào mũi Bu.',
    paper: '"Finally, the bottle is wrapped": gói là bước cuối cùng. Gói sớm thì giấy bị ướt, dính sơn và bị nắp kẹp.',
};
export const inOrder =
    'Đúng như sơ đồ: tạo hình, làm nguội, sơn, thử, lắp nắp, gói. Nhưng cái bình vẫn méo! Giấy trong ba cái máy còn sai.';

/** What he is going to check next. To understand it is to know where nobody looks. */
export const mutters: Record<PostId, Line> = {
    paint: say(
        'bolt',
        'The paint room is checked first.',
        'Phòng sơn được kiểm trước.',
    ),
    stairs: say(
        'bolt',
        "The stairs haven't been checked yet.",
        'Cầu thang chưa được kiểm.',
    ),
    lights: say(
        'bolt',
        'The lights by the door must be turned off.',
        'Đèn cạnh cửa phải được tắt.',
    ),
};
export const said = {
    why: say(
        'bolt',
        'Why has this machine been moved?',
        'Sao máy này bị dời chỗ?',
    ),
    hands: say('bolt', 'Hey! Hands off!', 'Này! Bỏ tay ra!'),
    out: say(
        'bolt',
        'You are being taken outside. Mind the step.',
        'Bạn đang được đưa ra ngoài. Coi chừng bậc thềm.',
    ),
    noise: say('bolt', 'What was that noise?', 'Tiếng gì đó?'),
    happy: say(
        'bolt',
        "It has been made correctly. I'm... happy?",
        'Nó được làm đúng rồi. Mình... đang vui?',
    ),
    works: say(
        'bu',
        'It works! Now we only need a hundred and ninety-nine more.',
        'Chạy rồi! Giờ chỉ cần thêm một trăm chín mươi chín cái nữa.',
    ),
    now: say(
        'bu',
        'Somebody is changing them right now!',
        'Có người đang sửa ngay lúc này!',
    ),
    locked: say(
        'bolt',
        'That paper comes from the control room. It has been locked since Monday.',
        'Giấy đó từ phòng điều khiển. Phòng đó bị khoá từ thứ Hai.',
    ),
};
export const printed = {
    en: 'The box is put in the bottle.',
    vi: 'Cái hộp được cho vào bình.',
};

export const excuse: Ask = {
    id: 'excuse',
    to: 'bolt',
    faces: { right: 'happy', wrong: 'wary' },
    item: t('Bolt has seen it', 'Bolt thấy rồi'),
    why: t(
        'Tell him why the machine is not where it was, and he trusts you again.',
        'Nói cho Bolt biết vì sao cái máy bị dời, để Bolt bớt nghi.',
    ),
    pieces: [
        'was wrong',
        'by the order',
        'it has been moved',
        'because the order',
    ],
    answer: ['it has been moved', 'because the order', 'was wrong'],
    also: [['because the order', 'was wrong', 'it has been moved']],
    comma: 'was wrong',
    end: '.',
    meaning: 'Nó đã được dời vì thứ tự bị sai.',
    right: 'Cái máy không tự đi, nó đã được dời: "has been" + V3. "Because" cho biết lý do.',
    order: '"Because the order" phải đi liền với "was wrong". Câu cần đủ: cái gì đã được làm, và vì sao.',
    slips: [
        {
            when: 'by the order',
            line: say(
                'bolt',
                'Moved by the order? Orders have no hands.',
                'Được thứ tự dời á? Thứ tự làm gì có tay.',
            ),
            why: 'Sau "by" là người làm. Thứ tự không dời máy được, nó là lý do: dùng "because".',
        },
    ],
    page: 1,
};

export const papers: readonly (Ask & { at: StationId; old: Text })[] = [
    {
        id: 'lift',
        at: 'shape',
        old: t(
            'The arm is lifted by the bottle.',
            'Cánh tay được cái bình nâng.',
        ),
        to: 'bolt',
        faces: { right: 'happy', wrong: 'wary' },
        item: t('Machine 1 · SHAPE', 'Máy 1 · tạo hình'),
        why: t(
            'The paper says it the wrong way round. Who lifts, and what is lifted?',
            'Giấy viết ngược. Ai nâng, và cái gì được nâng?',
        ),
        pieces: ['by the arm', 'lifts', 'the bottle', 'is lifted'],
        answer: ['the bottle', 'is lifted', 'by the arm'],
        end: '.',
        meaning: 'Cái bình được cánh tay nâng.',
        right: 'Cái bình được nâng (is lifted), và người làm là cánh tay nên đứng sau "by".',
        order: 'Bắt đầu bằng cái được nâng, rồi "is lifted", rồi ai làm.',
        slips: [
            {
                when: 'lifts',
                line: said.noise,
                why: '"The bottle lifts" là cái bình tự nhấc, nên nó ngã. Bình được nâng: "is lifted".',
            },
        ],
        page: 0,
    },
    {
        id: 'cool',
        at: 'paint',
        old: t(
            'The paint must be cooled after the bottle.',
            'Sơn phải được làm nguội sau cái bình.',
        ),
        to: 'bolt',
        faces: { right: 'happy', wrong: 'wary' },
        item: t('Machine 3 · PAINT', 'Máy 3 · sơn'),
        why: t(
            'What has to be cool, and when? The plan says it.',
            'Cái gì phải nguội, và nguội trước lúc nào? Sơ đồ có ghi.',
        ),
        pieces: [
            'must cooled',
            'before it is painted',
            'the bottle',
            'must be cooled',
        ],
        answer: ['the bottle', 'must be cooled', 'before it is painted'],
        also: [['before it is painted', 'the bottle', 'must be cooled']],
        comma: 'before it is painted',
        end: '.',
        meaning: 'Cái bình phải được làm nguội trước khi sơn.',
        right: 'Sau "must" là "be" + V3: bình phải được làm nguội. "Before" cho biết nguội trước, sơn sau.',
        order: 'Cái bình, rồi phải được làm gì, rồi trước lúc nào. Phần "before" cũng có thể đứng đầu.',
        slips: [
            {
                when: 'must cooled',
                why: 'Sau "must" phải có "be": "must be cooled". Thiếu "be" thì máy không hiểu.',
            },
        ],
        page: 0,
    },
    {
        id: 'test',
        at: 'test',
        old: t(
            'Every test has to be filled with bottles.',
            'Mỗi bài thử phải được đổ đầy bình.',
        ),
        to: 'bolt',
        faces: { right: 'happy', wrong: 'wary' },
        item: t('Machine 4 · TEST', 'Máy 4 · thử'),
        why: t(
            'Nobody fills a test. What is tested, and with what?',
            'Không ai đổ đầy một bài thử. Cái gì được thử, và thử bằng gì?',
        ),
        pieces: [
            'with hot water',
            'has to test',
            'every bottle',
            'has to be tested',
        ],
        answer: ['every bottle', 'has to be tested', 'with hot water'],
        end: '.',
        meaning: 'Mỗi cái bình phải được thử bằng nước nóng.',
        right: 'Bình được thử, không đi thử ai: "has to be" + V3. "With hot water" là thử bằng nước nóng.',
        order: 'Cái gì, phải được làm gì, rồi bằng gì.',
        slips: [
            {
                when: 'has to test',
                why: '"Every bottle has to test" là cái bình đi thử người khác, nên nó xịt vào Bu. Cần "has to be tested".',
            },
        ],
        page: 0,
    },
];

export const briefs = {
    plan: {
        title: t('Find the plan', 'Tìm sơ đồ gốc'),
        found: t(
            'Somebody has changed the instructions, and now the machines stand in the wrong order too.',
            'Có người đã sửa giấy hướng dẫn. Giờ cả thứ tự các máy cũng sai.',
        ),
        why: t(
            'The old plan says how a bottle is made. It was torn in two.',
            'Sơ đồ cũ ghi cách làm một cái bình. Nó bị xé làm hai.',
        ),
        steps: [
            t(
                'Get both halves: one is near, one at the other end.',
                'Lấy hai nửa sơ đồ: một nửa ở gần, một nửa ở cuối xưởng.',
            ),
            t(
                'Bolt is on guard. Do not get into his light: hide behind the crates.',
                'Bolt đang đi tuần. Đừng để bị rọi đèn: nấp sau mấy chồng thùng.',
            ),
            t(
                'He says aloud what he checks next. Then you know where he goes.',
                'Bolt hay nói mình sắp kiểm chỗ nào. Hiểu thì biết Bolt sắp đi đâu.',
            ),
        ],
    },
    push: {
        title: t('Put the line in order', 'Xếp lại dây chuyền'),
        found: t(
            'The plan is whole again. It tells what comes first and what comes after.',
            'Sơ đồ đã đủ. Nó cho biết việc nào làm trước, việc nào làm sau.',
        ),
        why: t(
            'Six machines stand in the wrong order, so every bottle goes wrong.',
            'Sáu cái máy đứng sai thứ tự, nên bình nào cũng hỏng.',
        ),
        steps: [
            t(
                'Stand at a machine, hold E and walk left or right to push it.',
                'Đứng cạnh một cái máy, giữ E rồi đi trái hoặc phải để đẩy.',
            ),
            t(
                'The bottle goes from left to right. The plan stays at the bottom of the screen.',
                'Bình chạy từ trái sang phải. Sơ đồ nằm sẵn ở cuối màn hình.',
            ),
            t(
                'Pull the lever on the right whenever you like: a bottle shows the first mistake.',
                'Gạt cần ở bên phải lúc nào cũng được: cái bình sẽ cho thấy lỗi đầu tiên.',
            ),
        ],
    },
    papers: {
        title: t('Put three papers right', 'Sửa ba tờ hướng dẫn'),
        found: t(
            'The order is right now, but the papers in three machines are still wrong.',
            'Thứ tự đã đúng, nhưng giấy trong ba cái máy vẫn sai.',
        ),
        why: t(
            'A machine does exactly what its paper says.',
            'Máy làm đúng y điều tờ giấy viết.',
        ),
        steps: [
            t(
                'Go to the machine with the arrow and press E.',
                'Tới cái máy có mũi tên, bấm E.',
            ),
            t(
                'Read the wrong sentence, and put together what it should say.',
                'Đọc câu sai, rồi ghép lại câu đúng.',
            ),
            t(
                'The first one has no clock. Bolt is busy with the lights.',
                'Tờ đầu không tính giờ. Bolt đang bận ở chỗ mấy cái đèn.',
            ),
        ],
    },
} satisfies Record<string, Brief>;

export const late =
    'Hết giờ, nhưng không sao: cứ đọc kỹ rồi ghép tiếp, không tính giờ nữa.';
export const nudges = {
    plan: say(
        'bu',
        'The other half must be at the far end.',
        'Nửa kia chắc ở cuối xưởng.',
    ),
    push: say(
        'bu',
        'What comes first? The plan says it.',
        'Việc nào làm đầu tiên? Sơ đồ có ghi.',
    ),
};
export const grammar = [
    {
        title: t('must be / has to be + V3', 'phải được làm'),
        note: t(
            'The bottle must be cooled. Every bottle has to be tested.',
            'Sau must, can, should, has to: be + V3.',
        ),
    },
    {
        title: t('has been + V3', 'đã được làm xong'),
        note: t(
            "It has been painted. The stairs haven't been checked yet.",
            'Việc đã xong, hoặc chưa xong (yet): has / have been + V3.',
        ),
    },
    {
        title: t('before, after, when', 'trước khi, sau khi, khi'),
        note: t(
            'It is cooled before it is painted. = First it is cooled, then it is painted.',
            'Nhìn từ nối để biết việc nào trước, việc nào sau.',
        ),
    },
];
export const tip = t(
    'Hold E and walk to push a machine. Crates hide you from the light.',
    'Giữ E và đi để đẩy máy. Nấp sau thùng thì đèn không rọi tới.',
);
