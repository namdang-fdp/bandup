/** Everything said in chapter 3: three questions, a morning that is not here yet, and an interview. From the script, word for word. */
import type { Line, Text } from '../../../../data/types';
import {
    ba,
    khang,
    ngan,
    scribble,
    text,
    thu,
    type Puzzle,
} from '../../kit/words';

/** Who you ask, and what you can get from them tomorrow. */
export const ASKS = ['khang', 'ngan', 'ba'] as const;
export type AskId = (typeof ASKS)[number];
export const THINGS = {
    khang: 'shirt',
    ngan: 'certificate',
    ba: 'glasses',
} as const;

export const things: Record<AskId, Text> = {
    khang: text('White shirt', 'Áo trắng'),
    ngan: text('Certificate', 'Giấy chứng nhận'),
    ba: text('Glasses', 'Cặp kính'),
};

const ORDER = text(
    'The question word comes first, then “will”, then “you”.',
    'Từ để hỏi đứng đầu, rồi tới “will”, rồi “you”.',
);
export const puzzles: Record<AskId, Puzzle> = {
    khang: {
        id: 'khang',
        hears: 'khang',
        item: text('Khang: the white shirt', 'Khang: cái áo trắng'),
        why: text(
            'He has lent it, and it is not dry yet. Ask for his place at eight tomorrow.',
            'Áo bạn ấy cho Thu mượn còn đang phơi. Hỏi xem tám giờ sáng mai Khang ở đâu.',
        ),
        meaning: 'Tám giờ sáng mai bạn sẽ ở đâu?',
        pieces: ['you will be', 'at eight tomorrow', 'will you be', 'where'],
        answer: ['where', 'will you be', 'at eight tomorrow'],
        also: [['at eight tomorrow', 'where', 'will you be']],
        because: text(
            'In a question “will” stands before “you”: “will you be”.',
            'Trong câu hỏi, “will” đứng trước “you”: “will you be”.',
        ),
        wrong: [
            {
                piece: 'you will be',
                line: khang(
                    'I will be... where? Are you telling me or asking me?',
                    'Mình sẽ ở... đâu? Bạn đang nói hay đang hỏi?',
                ),
                why: text(
                    '“you will be” tells something. To ask, turn it round: “will you be”.',
                    '“you will be” là câu kể. Muốn hỏi thì đảo lại: “will you be”.',
                ),
            },
            { why: ORDER },
        ],
        page: 1,
    },
    ngan: {
        id: 'ngan',
        hears: 'ngan',
        item: text('Ms. Ngan: the certificate', 'Cô Ngân: giấy chứng nhận'),
        why: text(
            'She has it copied. Ask what goes on in her life at half past eight.',
            'Cô đang đem đi sao. Hỏi xem lúc tám rưỡi cô sẽ đang làm gì.',
        ),
        meaning: 'Lúc tám rưỡi cô sẽ đang làm gì?',
        pieces: ['doing', 'will you be', 'do', 'at half past eight', 'what'],
        answer: ['what', 'will you be', 'doing', 'at half past eight'],
        also: [['at half past eight', 'what', 'will you be', 'doing']],
        because: text(
            'In the middle of something at a time in the future: “will be” + V-ing.',
            'Đang giữa chừng một việc vào một lúc ở tương lai: “will be” + V-ing.',
        ),
        wrong: [
            {
                piece: 'do',
                line: ngan(
                    'What will I be... do? Sorry, one more time?',
                    'Cô sẽ đang... làm? Nói lại giúp cô?',
                ),
                why: text(
                    'After “will you be” comes V-ing: “doing”.',
                    'Sau “will you be” là V-ing: “doing”.',
                ),
            },
            { why: ORDER },
        ],
        page: 0,
    },
    ba: {
        id: 'ba',
        hears: 'ba',
        item: text('Mr. Ba: the glasses', 'Chú Ba: cặp kính'),
        why: text(
            'They lie in the bakery, and it is closed now. Is he at work at quarter to nine?',
            'Kính để quên trong tiệm, mà tiệm đóng cửa rồi. Hỏi xem chín giờ kém mười lăm chú có đang làm không.',
        ),
        meaning: 'Chín giờ kém mười lăm chú có đang làm việc không?',
        pieces: ['working', 'at quarter to nine', 'will you', 'be working'],
        answer: ['will you', 'be working', 'at quarter to nine'],
        also: [['at quarter to nine', 'will you', 'be working']],
        because: text(
            'After “will you” you need “be” before V-ing: “be working”.',
            'Sau “will you” phải có “be” rồi mới tới V-ing: “be working”.',
        ),
        wrong: [
            {
                piece: 'working',
                line: ba(
                    "Will I working? I'm always working!",
                    'Chú sẽ làm? Lúc nào chú chẳng làm!',
                ),
                why: text(
                    '“be” is missing: “will you be working”.',
                    'Thiếu “be”: phải là “will you be working”.',
                ),
            },
            {
                why: text(
                    'For a yes or no, begin with “will you”.',
                    'Hỏi có hay không thì bắt đầu bằng “will you”.',
                ),
            },
        ],
        page: 1,
    },
};
/** Only in English until you have been there. */
export const replies: Record<AskId, Line> = {
    khang: khang(
        "I'll be fixing the speaker at the school gate until quarter past eight.",
        'Mình sẽ đang sửa loa ở cổng trường tới tám giờ mười lăm.',
    ),
    ngan: ngan(
        "I'll be having coffee at the market. I won't be at the station before nine.",
        'Cô sẽ đang uống cà phê ở chợ. Trước chín giờ cô không ở đài.',
    ),
    ba: ba(
        "Yes. I'll be carrying bread out of the back door. Don't come to the front!",
        'Có. Chú sẽ đang bê bánh ra cửa sau. Đừng tới cửa trước!',
    ),
};
/** Which way to go, when you leave them. */
export const ways: Record<AskId, Line> = {
    khang: khang(
        'The market street will be full of bikes at twenty past eight. Go round the school!',
        'Tám giờ hai mươi đường chợ sẽ đầy xe đạp. Đi vòng qua trường đi!',
    ),
    ngan: ngan(
        'A truck is about to stop in front of the bakery. Use the small street!',
        'Xe tải sắp dừng trước tiệm bánh. Đi đường nhỏ!',
    ),
    ba: thu('The bus is about to leave! Run!', 'Xe sắp chạy rồi! Chạy đi!'),
};
/** Why it was the right place at the right time. */
export const found: Record<AskId, Text> = {
    khang: text(
        '“until quarter past eight”: after 8:15 he is gone.',
        '“until quarter past eight”: tới 8:15, sau đó Khang đi mất.',
    ),
    ngan: text(
        '“I’ll be having coffee”: at 8:30 she is in the middle of it, at the stall with the cup.',
        '“I’ll be having coffee”: lúc 8:30 cô đang uống dở, ở quầy có ly cà phê.',
    ),
    ba: text(
        '“out of the back door”: behind the house, not at the front.',
        '“out of the back door”: cửa sau, không phải cửa trước.',
    ),
};

export const QUESTIONS = ['job', 'start', 'angry'] as const;
export type QuestionId = (typeof QUESTIONS)[number];
export const questions: Record<
    QuestionId,
    { ask: Line; right: Line; wrong: Line; because: Text; why: Text }
> = {
    job: {
        ask: ba('Why do you want this job?', 'Sao cháu muốn làm việc này?'),
        right: thu(
            "I'd like to learn how to bake, and I'm saving money for university.",
            'Cháu muốn học làm bánh, và cháu đang để dành tiền học đại học.',
        ),
        wrong: thu(
            'People have eaten bread for thousands of years.',
            'Người ta ăn bánh mì hàng nghìn năm rồi.',
        ),
        because: text(
            '“Why do you want…” asks for her own reasons: to learn, and to save money.',
            '“Why do you want…” hỏi lý do của chính Thu: học làm bánh và để dành tiền.',
        ),
        why: text(
            'This is about bread, not about why SHE wants the job.',
            'Câu này nói về bánh mì, không nói vì sao THU muốn làm.',
        ),
    },
    start: {
        ask: ba('When can you start?', 'Khi nào cháu bắt đầu được?'),
        right: thu(
            'I finish my course on Friday, so I can start next Monday.',
            'Thứ Sáu cháu học xong khoá, nên thứ Hai tới cháu làm được.',
        ),
        wrong: thu(
            'Monday was named after the moon.',
            'Thứ Hai được đặt tên theo mặt trăng.',
        ),
        because: text(
            '“When” asks for a time, and she gives one: next Monday.',
            '“When” hỏi thời gian, và Thu nói rõ: thứ Hai tới.',
        ),
        why: text(
            'There is a Monday in it, but it does not say when she can start.',
            'Có chữ “Monday” nhưng không nói khi nào Thu bắt đầu được.',
        ),
    },
    angry: {
        ask: ba(
            'What will you do if a customer is angry?',
            'Khách giận thì cháu sẽ làm gì?',
        ),
        right: thu(
            "I'll listen first, and then I'll try to help.",
            'Cháu sẽ lắng nghe trước, rồi cố giúp.',
        ),
        wrong: thu(
            'My neighbour is often angry with his motorbike.',
            'Hàng xóm cháu hay giận cái xe máy.',
        ),
        because: text(
            '“What will you do” asks for an action: listen, then help.',
            '“What will you do” hỏi việc Thu sẽ làm: lắng nghe rồi giúp.',
        ),
        why: text(
            'There is somebody angry in it, but it does not say what SHE will do.',
            'Có người giận, nhưng không nói THU sẽ làm gì.',
        ),
    },
};

export const said = {
    thu: thu(
        "I need my certificate, my white shirt and my glasses. I don't have any of them!",
        'Mình cần giấy chứng nhận, áo trắng và cặp kính. Mà không có món nào trong tay!',
    ),
    back: ba("I'm at the back!", 'Chú ở cửa sau!'),
    ducks: [
        scribble(
            'Did you know that ducks sleep with one eye open?',
            'Bạn có biết vịt ngủ mở một mắt không?',
        ),
        scribble(
            'That has nothing to do with anything. I love it.',
            'Chẳng liên quan gì hết. Mình thích lắm.',
        ),
    ],
    interesting: ba(
        "That's interesting, but it isn't what I asked.",
        'Hay đó, nhưng chú đâu hỏi vậy.',
    ),
    sure: thu(
        "I won't be late! Tomorrow morning I'll know where everybody will be.",
        'Mình sẽ không trễ! Sáng mai mình biết mọi người sẽ ở đâu rồi.',
    ),
    hook: ngan(
        "The nine o'clock news has gone! If I have nothing to read tonight, they'll close the station!",
        'Bản tin chín giờ mất rồi! Tối nay không có gì để đọc thì họ sẽ đóng cửa đài!',
    ),
} as const;

export const quests = {
    ask: text(
        'Thu needs three things for her interview, and can only get them tomorrow morning.',
        'Thu cần ba món để đi phỏng vấn, mà cả ba chỉ lấy được vào sáng mai.',
    ),
    morning: text(
        'You see tomorrow. Find the way for Thu: be there when each of them is there.',
        'Bạn đang xem trước ngày mai. Tới đúng chỗ, đúng lúc từng người có mặt.',
    ),
    talk: text(
        'Scribble puts wrong answers into her head.',
        'Scribble thả câu lạc đề vào đầu Thu. Chọn câu trả lời đúng câu hỏi!',
    ),
};
export const goals = {
    thu: text('Talk to Thu', 'Nói chuyện với Thu'),
    ask: (n: number): Text =>
        text(
            `Ask who will be where tomorrow · ${n}/3`,
            `Hỏi xem sáng mai ai ở đâu · ${n}/3`,
        ),
    clock: text(
        'Pull the hand of the big clock: to tomorrow at 8:00',
        'Kéo kim đồng hồ lớn: xem sáng mai lúc 8:00',
    ),
    morning: (n: number): Text =>
        text(
            `Get the three things before the bus at 8:55 · ${n}/3`,
            `Lấy đủ ba món trước chuyến xe 8:55 · ${n}/3`,
        ),
    bus: text(
        'You have all three! Get on the bus before 8:55',
        'Đủ ba món! Lên xe buýt trước 8:55',
    ),
    ride: text('To the bakery!', 'Tới tiệm bánh!'),
    talk: (n: number): Text =>
        text(
            `Help Thu answer the question · ${n}/3`,
            `Giúp Thu trả lời đúng câu hỏi · ${n}/3`,
        ),
    end: text('Back to this afternoon', 'Về lại chiều nay'),
};
export const words = {
    talk: text('Talk', 'Nói chuyện'),
    ask: text('Ask', 'Hỏi'),
    pull: text('Hold E: pull the hand', 'Giữ E: kéo kim'),
    look: text('Look here', 'Tìm ở đây'),
    knock: text('Knock', 'Gõ cửa'),
    board: text('Get on', 'Lên xe'),
    found: text('Right time, right place!', 'Đúng lúc, đúng chỗ!'),
    empty: text('Nobody is here', 'Không có ai'),
};
export const misses = {
    early: text(
        'Too early: nobody has come yet. Read in the notebook (N) what they said, or hold R.',
        'Sớm quá, chưa có ai tới. Mở sổ tay (N) xem lại lời họ, hoặc giữ R cho giờ chạy nhanh.',
    ),
    late: text(
        'Too late: they have gone. Press Q to go 10 minutes back.',
        'Trễ rồi, họ đi mất. Bấm Q để lùi lại 10 phút.',
    ),
    stall: text(
        'Ms. Ngan does not sit here. What does she drink?',
        'Cô Ngân không ngồi quầy này. Cô nói cô sẽ đang uống gì?',
    ),
    front: text(
        'The front door is locked. He said where he will be: read it in the notebook (N).',
        'Cửa trước khoá. Chú đã nói chú ở đâu: xem sổ tay (N).',
    ),
    bikes: text(
        'The street is full of bikes. Khang told you another way.',
        'Đường này đầy xe đạp, không qua được. Khang đã chỉ đường khác.',
    ),
    things: text(
        'Thu still needs something. Press Q to go 10 minutes back.',
        'Thu còn thiếu món. Bấm Q để lùi lại 10 phút rồi đi tìm.',
    ),
    bus: text(
        'The bus left at 8:55. You are back at 8:40, with everything you have.',
        'Xe chạy lúc 8:55 mất rồi. Bạn về lại 8:40, món đã lấy vẫn còn.',
    ),
};

export const grammar = [
    {
        title: text('will be + V-ing', 'will be + V-ing: sẽ đang làm'),
        note: text(
            'In the middle of something at a time in the future.',
            'Đang giữa chừng một việc vào một lúc ở tương lai. At nine, I’ll be working. (Chín giờ mình đang làm dở.)',
        ),
    },
    {
        title: text('Questions with will', 'Câu hỏi với will'),
        note: text(
            '“will” stands before the person: Where will you be?',
            '“will” đứng trước người: Where will you be? (Bạn sẽ ở đâu?) Will you be working? (Bạn sẽ đang làm chứ?)',
        ),
    },
    {
        title: text('be about to', 'be about to: sắp'),
        note: text(
            'It happens in a moment, not yet: The bus is about to leave.',
            'Sắp xảy ra ngay, chưa xảy ra: The bus is about to leave. (Xe sắp chạy.)',
        ),
    },
    {
        title: text('The time', 'Nói giờ'),
        note: text(
            'quarter past eight = 8:15, half past eight = 8:30, quarter to nine = 8:45',
            'quarter past eight = 8:15, half past eight = 8:30, quarter to nine = 8:45. “until” nghĩa là cho tới lúc đó.',
        ),
    },
];
/** For the coordinator who makes the voices. */
export const spoken = {
    replies,
    ways,
    said,
    questions: QUESTIONS.map((id) => {
        const { ask, right, wrong } = questions[id];
        return [ask, right, wrong];
    }),
    // Ms. Ngan and Mr. Ba repeat your mistake. Nobody should learn that by ear, so it is only read.
    wrong: puzzles.khang.wrong.map(({ line }) => line),
};
