/** Everything said and read in chapter 4. From the script, word for word. */
import type { Line, Text } from '../../../../data/types';
import type { Fork } from '../../../../street/engine/forks';
import { khang, ngan, scribble, text, thu } from '../../kit/words';

export const WAYS = [
    'steps',
    'round',
    'tank',
    'store',
    'left',
    'right',
] as const;
export type Way = (typeof WAYS)[number];

export const forks: readonly Fork<Way>[] = [
    {
        call: khang(
            'The steps look shorter. However, the gate at the top is locked!',
            'Lối bậc đá trông ngắn hơn. Nhưng cổng trên cùng khoá rồi!',
        ),
        right: 'round',
        wrong: ['steps'],
    },
    {
        call: thu(
            "It's going to hide behind the water tank because it's tired!",
            'Nó sắp trốn sau bồn nước vì mệt rồi!',
        ),
        right: 'tank',
        wrong: ['store'],
    },
    {
        call: ngan(
            "Although the left path is dark, it's the only safe one!",
            'Lối trái tuy tối nhưng là lối duy nhất an toàn!',
        ),
        right: 'left',
        wrong: ['right'],
    },
];
/** Why this way was right, and why the other one was not. */
export const reasons: readonly { right: Text; wrong: Text }[] = [
    {
        right: text(
            '“However” turns it round: what comes after it counts. The gate is locked, so go round.',
            '“However” lật ngược câu trước: điều đứng sau mới quan trọng. Cổng khoá, nên đi đường vòng.',
        ),
        wrong: text(
            'The gate is locked. Khang said “However”: listen to what comes after it.',
            'Cổng khoá. Khang có nói “However” (tuy nhiên): hãy nghe phần đứng sau chữ đó.',
        ),
    },
    {
        right: text(
            '“behind the water tank”: that is where it is going to hide. “because” only says why.',
            '“behind the water tank” là chỗ nó sắp trốn. “because” chỉ nói lý do.',
        ),
        wrong: text(
            'Only old paper here. Thu named a place: “behind the …”.',
            'Ở đây chỉ có giấy cũ. Thu có nói tên một chỗ: “behind the …” (đằng sau …).',
        ),
    },
    {
        right: text(
            '“Although” + something bad, and then what counts: this path is safe.',
            '“Although” + điều không hay, rồi mới tới ý chính: lối này an toàn.',
        ),
        wrong: text(
            'The bridge is broken. “the only safe one” is the path after “Although”.',
            'Cầu gãy rồi. “the only safe one” (lối duy nhất an toàn) là lối đứng sau “Although”.',
        ),
    },
];

export type Sheet = Text & { why: Text; right?: true };
type Gate = {
    ask: Line;
    /** The words that say what it asks. */
    keys: readonly string[];
    sheets: readonly Sheet[];
};
export const gates: readonly Gate[] = [
    {
        ask: ngan(
            'What are you going to do after you finish school?',
            'Học xong phổ thông bạn định làm gì?',
        ),
        keys: ['What', 'going to do', 'after'],
        sheets: [
            {
                ...text(
                    'My school has three buildings. The oldest one was built before my father was born.',
                    'Trường mình có ba toà nhà. Toà cũ nhất xây từ trước khi bố mình sinh ra.',
                ),
                why: text(
                    'This is about the school, not about a plan.',
                    'Đoạn này nói về trường, không nói về kế hoạch.',
                ),
            },
            {
                ...text(
                    "I'm going to study nursing in Huế because I like helping people. After that, I'd like to work in a small hospital.",
                    'Mình định học điều dưỡng ở Huế vì thích giúp người khác. Sau đó mình muốn làm ở một bệnh viện nhỏ.',
                ),
                why: text(
                    '“I’m going to …, After that, …”: a plan after school. That is what it asks.',
                    '“I’m going to …”, rồi “After that, …”: đúng là kế hoạch sau khi học xong.',
                ),
                right: true,
            },
            {
                ...text(
                    'Last year I studied hard, so I passed all my exams.',
                    'Năm ngoái mình học chăm nên thi đậu hết.',
                ),
                why: text(
                    'This is about the past: “Last year”.',
                    'Đoạn này nói về quá khứ: “Last year” (năm ngoái).',
                ),
            },
        ],
    },
    {
        ask: ngan(
            'Why is a part-time job useful for students?',
            'Vì sao việc làm thêm có ích cho học sinh?',
        ),
        keys: ['Why', 'useful'],
        sheets: [
            {
                ...text(
                    'My brother has a part-time job. He goes there by bike and comes home at nine.',
                    'Anh mình có việc làm thêm. Anh đi xe đạp và về lúc chín giờ.',
                ),
                why: text(
                    'It has the words “part-time job”, but it does not say why that is useful.',
                    'Có chữ “part-time job” nhưng không nói vì sao có ích.',
                ),
            },
            {
                ...text(
                    'Part-time jobs are difficult to find, and many shops close early.',
                    'Việc làm thêm khó tìm, và nhiều tiệm đóng cửa sớm.',
                ),
                why: text(
                    'This says what is difficult, not what is useful.',
                    'Đoạn này nói cái khó, không nói cái có ích.',
                ),
            },
            {
                ...text(
                    'Students can earn some money. They also learn how to work with other people, so they will be ready for a real job.',
                    'Học sinh kiếm được ít tiền. Các bạn còn học cách làm việc với người khác, nên sẽ sẵn sàng cho công việc thật.',
                ),
                why: text(
                    'Two good things for students: money, and learning to work with others. That is why.',
                    'Hai điều có ích cho học sinh: có tiền và học làm việc với người khác. Đúng là trả lời “Why”.',
                ),
                right: true,
            },
        ],
    },
    {
        ask: ngan(
            'How will schools change in the next twenty years?',
            'Hai mươi năm tới trường học sẽ thay đổi thế nào?',
        ),
        keys: ['How', 'change', 'next twenty years'],
        sheets: [
            {
                ...text(
                    'I think students will spend less time in classrooms. However, they will still need teachers to guide them.',
                    'Mình nghĩ học sinh sẽ ít ngồi lớp hơn. Tuy nhiên các bạn vẫn cần thầy cô hướng dẫn.',
                ),
                why: text(
                    'It says what will be different, and what will stay: “will” for the next twenty years.',
                    'Đoạn này nói điều gì sẽ khác và điều gì vẫn còn: “will” cho hai mươi năm tới.',
                ),
                right: true,
            },
            {
                ...text(
                    'Schools should never change. I love my old classroom.',
                    'Trường học không nên đổi. Mình yêu lớp cũ.',
                ),
                why: text(
                    'This is what somebody would like, not how schools will change.',
                    'Đoạn này nói ý thích, không nói trường sẽ đổi ra sao.',
                ),
            },
            {
                ...text(
                    'Twenty years ago, students wrote everything by hand.',
                    'Hai mươi năm trước học sinh viết tay hết.',
                ),
                why: text(
                    '“Twenty years ago” is the past. It asks about the next twenty years.',
                    '“Twenty years ago” là quá khứ. Câu hỏi nói hai mươi năm TỚI.',
                ),
            },
        ],
    },
];
/** What to ask yourself before you paste one. */
export const hint = text(
    'What does it ask: why, how, or a plan? And about when?',
    'Cổng hỏi điều gì: vì sao, thế nào hay định làm gì? Và hỏi về lúc nào?',
);

/* The nine o'clock news */

export const QUESTION = text(
    'What will happen at the school open day?',
    'Ngày hội mở cửa trường sẽ có gì?',
);
export const PARTS = ['a', 'b', 'c', 'd', 'e', 'f', 'g'] as const;
export type PartId = (typeof PARTS)[number];
export const ORDER: readonly PartId[] = ['b', 'f', 'a', 'c', 'e'];
/** As they lie on the ground. */
export const parts: Record<PartId, Text> = {
    a: text(
        'After that, students are going to show their projects in the classrooms.',
        'Sau đó học sinh sẽ giới thiệu dự án trong các lớp.',
    ),
    b: text(
        'Our school is having an open day next Saturday.',
        'Thứ Bảy tới trường mình có ngày hội mở cửa.',
    ),
    c: text(
        'However, one of these classrooms will be closed because it is being painted.',
        'Tuy nhiên, một trong các lớp đó sẽ đóng vì đang được sơn.',
    ),
    d: text(
        "My uncle's dog is afraid of classrooms.",
        'Con chó của chú mình sợ lớp học.',
    ),
    e: text('We hope to see you there!', 'Hẹn gặp bạn ở đó!'),
    f: text(
        'First, the head teacher will welcome the visitors in the hall.',
        'Đầu tiên, hiệu trưởng sẽ đón khách ở hội trường.',
    ),
    g: text('Open doors let in a lot of wind.', 'Cửa mở thì gió lùa nhiều.'),
};
/** Why this one cannot stand where you put it. */
export const misplaced: Record<PartId, Text> = {
    a: text(
        '“After that” needs something before it: what happens first?',
        '“After that” (sau đó) cần có một việc đứng trước: việc đầu tiên là gì?',
    ),
    b: text(
        'This one says what the news is about, and when. It opens the report.',
        'Câu này cho biết có chuyện gì, khi nào. Nó phải mở đầu bản tin.',
    ),
    c: text(
        '“these classrooms”: which ones? The sentence with “the classrooms” comes first.',
        '“these classrooms” là những lớp nào? Câu có “the classrooms” phải đứng trước.',
    ),
    d: text(
        'It has the word “classrooms”, but it says nothing about the open day. Leave it out.',
        'Có chữ “classrooms” nhưng không nói gì về ngày hội. Bỏ câu này.',
    ),
    e: text(
        'This is how you say goodbye. Is everything said already?',
        'Đây là lời chào cuối bản tin. Đã nói hết chưa?',
    ),
    f: text(
        '“First” is the first thing that happens. What is it that begins? Say that before.',
        '“First” là việc đầu tiên của ngày hội. Trước đó phải cho biết có ngày hội gì.',
    ),
    g: text(
        '“Open doors” is not “open day”. It does not answer the question. Leave it out.',
        '“Open doors” (cửa mở) không phải “open day” (ngày hội mở cửa). Không trả lời câu hỏi. Bỏ câu này.',
    ),
};
export const wholeWhy = text(
    'What and when, First, After that, one exception, goodbye. The dog and the wind do not answer the question.',
    'Chuyện gì và khi nào, “First”, “After that”, một ngoại lệ, rồi lời chào. Con chó và cơn gió không trả lời câu hỏi.',
);

export const said = {
    /** It waits for you, and tells you something. */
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
    asked: ngan("I didn't ask that.", 'Tôi đâu hỏi vậy.'),
    sad: [
        scribble(
            "You threw those two away. That's what they did to me.",
            'Bạn bỏ hai câu đó. Người ta cũng làm vậy với tôi.',
        ),
        scribble(
            "I was a lovely paragraph about my grandmother's ducks. The question was about traffic.",
            'Tôi từng là một đoạn văn dễ thương về đàn vịt của bà. Đề bài thì hỏi về giao thông.',
        ),
    ],
    storm: scribble(
        'Tonight, everybody is going to hear about ducks!',
        'Tối nay ai cũng sẽ nghe chuyện vịt!',
    ),
};

export const quests = {
    chase: text(
        'Scribble has the nine o’clock news. Without it they will close the station!',
        'Scribble cầm bản tin chín giờ. Không có tin thì đài bị đóng cửa!',
    ),
    gates: text(
        'Each gate asks a question. Only the paper that answers it opens the gate.',
        'Mỗi cổng hỏi một câu. Chỉ tờ giấy trả lời đúng câu đó mới mở được cổng.',
    ),
    news: text(
        'Scribble dropped the news. Seven sentences, but two do not belong there.',
        'Scribble làm rơi bản tin. Có bảy câu, mà hai câu lạc đề.',
    ),
};
export const goals = {
    chase: text('Follow Scribble!', 'Đuổi theo Scribble!'),
    listen: text(
        'Which way? Listen to your friends!',
        'Đi lối nào? Nghe bạn gọi!',
    ),
    catch: (n: number) =>
        text(
            `Catch the paper that answers the question · ${n}/3`,
            `Bắt tờ trả lời đúng câu hỏi · ${n}/3`,
        ),
    paste: (n: number) =>
        text(`Paste it on the gate · ${n}/3`, `Dán tờ giấy vào cổng · ${n}/3`),
    through: text('Go through the gate', 'Chạy qua cổng'),
    board: text('Go to the notice board', 'Tới bảng tin'),
    news: text(
        "Put the nine o'clock news in order",
        'Xếp lại bản tin chín giờ',
    ),
    end: text('Listen to Scribble', 'Nghe Scribble nói'),
};
export const words = {
    take: text('Catch it', 'Bắt lấy'),
    swap: text('Take this one', 'Đổi lấy tờ này'),
    paste: text('Paste it', 'Dán vào cổng'),
    board: text('Put the news in order', 'Xếp bản tin'),
    dead: text('Wrong way', 'Đường cụt'),
    way: text('The right way', 'Đúng đường'),
};

export const grammar: readonly { title: Text; note: Text }[] = [
    {
        title: text('However, although', 'However, although'),
        note: text(
            '“However,” turns round what came before: listen to what follows. “Although …, …”: the important part is the second one.',
            '“However,” lật ngược câu trước: nghe kỹ phần đứng sau. “Although …, …”: ý chính nằm ở vế thứ hai.',
        ),
    },
    {
        title: text('What does it ask?', 'Đề hỏi gì?'),
        note: text(
            'Find two things in the question: what it is about, and what it asks (why, how, a plan; past or future). The same words are not yet an answer.',
            'Tìm hai thứ trong câu hỏi: hỏi về cái gì, và hỏi điều gì (vì sao, thế nào, định làm gì; quá khứ hay tương lai). Có chung chữ chưa chắc là trả lời.',
        ),
    },
    {
        title: text('A report in order', 'Thứ tự của bản tin'),
        note: text(
            'What and when → First, → After that, → However, → goodbye. “these classrooms” comes after “the classrooms”.',
            'Chuyện gì, khi nào → First, → After that, → However, → lời chào. “these classrooms” đứng sau câu có “the classrooms”.',
        ),
    },
];

/** What is said aloud, for the one who makes the voices. The papers are only read. */
export const spoken = {
    calls: forks.map(({ call }) => call),
    asks: gates.map(({ ask }) => ask),
    said,
};
