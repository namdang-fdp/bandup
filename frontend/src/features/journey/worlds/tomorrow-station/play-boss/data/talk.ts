/** Everything said and read on the tower. From the script, word for word. */
import type { Text } from '../../../../data/types';
import type { Exercise } from '../../../../data/lesson';
import { lesson as one } from '../../lesson-1';
import { lesson as two } from '../../lesson-2';
import { lesson as three } from '../../lesson-3';
import { lesson as four } from '../../lesson-4';
import { bu, ngan, scribble, text, thu } from '../../kit/words';

export const said = {
    ask: scribble(
        "Ask me anything! I'll tell you about something else!",
        'Hỏi gì cũng được! Tôi sẽ trả lời chuyện khác!',
    ),
    build: ngan(
        'Help me build the report. Every line must answer the question!',
        'Giúp cô ghép bản tin. Câu nào cũng phải trả lời đúng câu hỏi nhé!',
    ),
    duck: scribble(
        'Put a duck in it. Just one!',
        'Cho một con vịt vào đi. Một con thôi!',
    ),
    lost: scribble(
        'And now, back to ducks!',
        'Còn bây giờ, trở lại chuyện vịt!',
    ),
    peace: [
        scribble(
            "It was a good report. There weren't any ducks, but it was good.",
            'Bài hay. Không có con vịt nào, mà vẫn hay.',
        ),
        ngan(
            'We need somebody for the late show. At eleven, nobody asks any questions.',
            'Đài đang cần người cho chương trình khuya. Mười một giờ thì không ai hỏi gì cả.',
        ),
        scribble('I can talk about anything?', 'Tôi nói gì cũng được?'),
        ngan('Anything you like.', 'Gì cũng được.'),
    ],
    thu: thu(
        "I'm going to sleep early. I'm ready!",
        'Mình đi ngủ sớm đây. Mình sẵn sàng rồi!',
    ),
    old: ngan(
        'Tomorrow at seven, a train leaves from the old station. One passenger will have a ticket made of eight pieces.',
        'Bảy giờ sáng mai, một chuyến tàu rời ga cũ. Một hành khách sẽ có tấm vé ghép từ tám mảnh.',
    ),
    me: bu("Eight pieces. That's me!", 'Tám mảnh. Là mình đó!'),
    late: ngan(
        "There's one more line. It says, 'Don't be late, Bu.'",
        'Còn một dòng nữa. Ghi là: “Đừng trễ nhé, Bu.”',
    ),
} as const;

/* Round 1 */

type Sheet = Text & { why: Text; right?: true };
/** The first sheet falls on the left. */
export const asks = [
    {
        ask: ngan('When will the results come out?', 'Khi nào có kết quả?'),
        sheets: [
            {
                ...text(
                    'They will be on the website on Friday.',
                    'Thứ Sáu sẽ có trên trang web.',
                ),
                why: text(
                    '“When” asks for a time: “on Friday”.',
                    '“When” hỏi lúc nào: “on Friday” là câu trả lời.',
                ),
                right: true,
            },
            {
                ...text(
                    'The results were better last year.',
                    'Năm ngoái kết quả tốt hơn.',
                ),
                why: text(
                    'It talks about the results too, but not about when they come.',
                    'Cũng nói về kết quả, nhưng không nói khi nào có.',
                ),
            },
        ],
    },
    {
        ask: ngan('Why is Thu saving money?', 'Vì sao Thu để dành tiền?'),
        sheets: [
            {
                ...text(
                    'She keeps it in a small blue box.',
                    'Bạn ấy cất trong cái hộp xanh nhỏ.',
                ),
                why: text(
                    'This says where the money is. “Why” asks for a reason.',
                    'Câu này nói tiền để ở đâu. “Why” hỏi lý do.',
                ),
            },
            {
                ...text(
                    "Because she's going to go to university.",
                    'Vì bạn ấy sắp vào đại học.',
                ),
                why: text(
                    '“Why” asks for a reason, and “Because” gives one.',
                    '“Why” hỏi lý do, “Because” đưa ra lý do.',
                ),
                right: true,
            },
        ],
    },
    {
        ask: ngan(
            'What will you be doing at nine tonight?',
            'Chín giờ tối nay bạn sẽ đang làm gì?',
        ),
        sheets: [
            {
                ...text(
                    "I'll be listening to the news.",
                    'Mình sẽ đang nghe tin.',
                ),
                why: text(
                    '“What will you be doing” asks what is going on then: “I’ll be listening”.',
                    '“What will you be doing” hỏi lúc đó đang làm dở việc gì: “I’ll be listening”.',
                ),
                right: true,
            },
            {
                ...text(
                    'Nine is my favourite number.',
                    'Chín là số mình thích nhất.',
                ),
                why: text(
                    'Only the word “nine” is the same. It does not say what you will be doing.',
                    'Chỉ giống chữ “nine”. Câu này không nói lúc đó bạn làm gì.',
                ),
            },
        ],
    },
] as const satisfies readonly {
    ask: ReturnType<typeof ngan>;
    sheets: readonly [Sheet, Sheet];
}[];

/* Round 2 */

type Step = {
    /** With `___` where the word goes. */
    gap: string;
    /** The whole of it, when it is right. */
    full: Text;
    /** From left to right. */
    words: readonly { word: string; why: Text; right?: true }[];
};
export const steps: readonly Step[] = [
    {
        gap: 'I want to be a teacher ___ I love working with children.',
        full: text(
            'I want to be a teacher because I love working with children.',
            'Mình muốn làm giáo viên vì thích làm việc với trẻ em.',
        ),
        words: [
            {
                word: 'although',
                why: text(
                    '“although” is for a surprise. Here comes the reason.',
                    '“although” nói điều bất ngờ. Ở đây vế sau là lý do.',
                ),
            },
            {
                word: 'so',
                why: text(
                    'After “so” comes a result. Loving the work is the reason.',
                    'Sau “so” là kết quả. Thích trẻ em lại là lý do.',
                ),
            },
            {
                word: 'because',
                why: text(
                    'What follows is the reason: “because”.',
                    'Vế sau là lý do muốn làm giáo viên: “because”.',
                ),
                right: true,
            },
        ],
    },
    {
        gap: '___ the job is hard, she enjoys it.',
        full: text(
            'Although the job is hard, she enjoys it.',
            'Dù công việc vất vả, cô ấy vẫn thích.',
        ),
        words: [
            {
                word: 'Although',
                why: text(
                    'Hard, and still she enjoys it. “the job is hard” is a whole sentence: “Although”.',
                    'Vất vả mà vẫn thích. “the job is hard” là một câu đủ: dùng “Although”.',
                ),
                right: true,
            },
            {
                word: 'Despite',
                why: text(
                    'After “Despite” comes a noun, not a sentence like “the job is hard”.',
                    'Sau “Despite” là danh từ, không phải một câu như “the job is hard”.',
                ),
            },
            {
                word: 'However',
                why: text(
                    '“However,” starts a new sentence after another one. It cannot join these two.',
                    '“However,” mở đầu câu mới, đứng sau một câu khác. Nó không nối được hai vế này.',
                ),
            },
        ],
    },
    {
        gap: 'He is taking a course ___ get a better job.',
        full: text(
            'He is taking a course in order to get a better job.',
            'Anh ấy đang học một khoá để có việc tốt hơn.',
        ),
        words: [
            {
                word: 'because',
                why: text(
                    'After “because” comes a sentence. Here is only “get”.',
                    'Sau “because” là một câu đủ. Ở đây chỉ có động từ “get”.',
                ),
            },
            {
                word: 'in order to',
                why: text(
                    'A purpose, with a plain verb after it: “in order to get”.',
                    'Chỉ mục đích, sau đó là động từ nguyên mẫu: “in order to get”.',
                ),
                right: true,
            },
            {
                word: 'despite',
                why: text(
                    'A better job is what he wants, not something in his way.',
                    'Việc tốt hơn là điều anh ấy muốn, không phải điều cản trở.',
                ),
            },
        ],
    },
    {
        gap: 'The interview went well. ___, she is going to start on Monday.',
        full: text(
            'The interview went well. As a result, she is going to start on Monday.',
            'Phỏng vấn suôn sẻ. Kết quả là thứ Hai bạn ấy bắt đầu làm.',
        ),
        words: [
            {
                word: 'However',
                why: text(
                    'It went well and she starts: no surprise, so not “However”.',
                    'Phỏng vấn tốt nên được đi làm: không có gì trái ngược để dùng “However”.',
                ),
            },
            {
                word: 'As a result',
                why: text(
                    'It went well, and that is why she starts: “As a result”.',
                    'Phỏng vấn tốt nên được đi làm: “As a result” chỉ kết quả.',
                ),
                right: true,
            },
            {
                word: 'For example',
                why: text(
                    'Starting on Monday is not an example. It is what came of it.',
                    'Thứ Hai đi làm không phải ví dụ, mà là kết quả.',
                ),
            },
        ],
    },
];

/* Round 3 */

export const fair = ngan(
    'What will happen at the job fair next Saturday?',
    'Ngày hội việc làm thứ Bảy tới sẽ có gì?',
);
export const facts: readonly Sheet[] = [
    {
        ...text("Last year's fair was in the rain.", 'Hội năm ngoái trời mưa.'),
        why: text(
            'This was last year. The question asks about next Saturday.',
            'Chuyện năm ngoái. Đề hỏi thứ Bảy tới.',
        ),
    },
    {
        ...text('Ten companies are coming.', 'Mười công ty sẽ tới.'),
        why: text(
            'It tells you who will be there on Saturday.',
            'Cho biết hôm đó có ai tới.',
        ),
        right: true,
    },
    {
        ...text(
            'Fair hair is common in some countries.',
            'Tóc vàng phổ biến ở vài nước.',
        ),
        why: text(
            'This “fair” is a colour of hair, not the job fair.',
            '“fair” ở đây là tóc vàng, không phải ngày hội.',
        ),
    },
    {
        ...text(
            'Mr. Ba is going to talk about his bakery.',
            'Chú Ba sẽ nói về tiệm bánh.',
        ),
        why: text(
            '“is going to talk”: one thing that will happen at the fair.',
            '“is going to talk”: một việc sẽ có ở ngày hội.',
        ),
        right: true,
    },
    {
        ...text('My cousin hates Saturdays.', 'Anh họ mình ghét thứ Bảy.'),
        why: text(
            'Saturday, yes. But it says nothing about the fair.',
            'Có chữ “Saturday”, nhưng không nói gì về ngày hội.',
        ),
    },
    {
        ...text(
            'Visitors will practise for interviews.',
            'Khách sẽ được tập phỏng vấn.',
        ),
        why: text(
            '“will practise”: that is what visitors will do there.',
            '“will practise”: việc khách sẽ làm ở đó.',
        ),
        right: true,
    },
];
/** So many of them answer. */
export const RIGHT_FACTS = facts.filter(({ right }) => right).length;

/* Round 4 */

type Strip = { en: string; vi?: string; why: Text; right?: true };
const opening = text(
    'The first line must say what happens, when and where.',
    'Câu đầu phải cho biết chuyện gì, khi nào, ở đâu.',
);
export const slots: readonly { name: Text; strips: readonly Strip[] }[] = [
    {
        name: text('The opening', 'Mở bài'),
        strips: [
            { en: 'Hi everybody, guess what I ate today!', why: opening },
            {
                en: 'Next Saturday our town is having a job fair at the high school.',
                vi: 'Thứ Bảy tới thị trấn mình có ngày hội việc làm ở trường cấp ba.',
                why: text(
                    'What, when and where: a job fair, next Saturday, at the high school.',
                    'Có đủ chuyện gì, khi nào, ở đâu: hội việc làm, thứ Bảy tới, ở trường cấp ba.',
                ),
                right: true,
            },
            { en: 'Jobs are older than history.', why: opening },
        ],
    },
    {
        name: text('The first thing', 'Việc đầu tiên'),
        strips: [
            {
                en: 'First, Mr. Ba talked about his bakery last year.',
                why: text(
                    'The question is what “will happen”. “talked … last year” is over.',
                    'Đề hỏi “will happen”: chuyện sắp tới. “talked … last year” là chuyện đã qua.',
                ),
            },
            {
                en: 'First, bread needs flour and water.',
                why: text(
                    'The question is what will happen at the fair. This is about bread.',
                    'Đề hỏi chuyện sắp tới ở ngày hội. Câu này nói cách làm bánh.',
                ),
            },
            {
                en: 'First, Mr. Ba is going to talk about his bakery.',
                vi: 'Đầu tiên chú Ba sẽ nói về tiệm bánh.',
                why: text(
                    '“is going to talk”: still to come, and at the fair.',
                    '“is going to talk”: chuyện sắp tới, ở ngày hội.',
                ),
                right: true,
            },
        ],
    },
    {
        name: text('The next thing', 'Việc tiếp theo'),
        strips: [
            {
                en: 'After that, visitors will meet people from ten companies and practise for interviews.',
                vi: 'Sau đó khách sẽ gặp người của mười công ty và tập phỏng vấn.',
                why: text(
                    'Two more things that “will” happen there.',
                    'Thêm hai việc “will” có ở ngày hội.',
                ),
                right: true,
            },
            {
                en: 'After that, the visitors went home.',
                why: text(
                    '“went” tells of something that is over.',
                    '“went” kể chuyện đã qua.',
                ),
            },
            {
                en: 'After that, ducks swim south every winter.',
                why: text(
                    'Ducks do not answer the question.',
                    'Câu này lạc đề: chuyện vịt không trả lời câu hỏi.',
                ),
            },
        ],
    },
    {
        name: text('Some advice', 'Lời khuyên'),
        strips: [
            {
                en: 'Although the fair lasts all day, but you should come early.',
                why: text(
                    'With “Although” there is no “but”.',
                    'Có “Although” rồi thì không thêm “but”.',
                ),
            },
            {
                en: 'Although the fair lasts all day, you should come early.',
                vi: 'Tuy hội kéo dài cả ngày, bạn nên tới sớm.',
                why: text(
                    '“Although” + a whole sentence, a comma, and then the advice.',
                    '“Although” + một câu đủ, dấu phẩy, rồi tới lời khuyên.',
                ),
                right: true,
            },
            {
                en: 'Despite the fair lasts all day, you should come early.',
                why: text(
                    'After “Despite” comes a noun, not a sentence.',
                    'Sau “Despite” là danh từ, không phải một câu.',
                ),
            },
        ],
    },
    {
        name: text('The end', 'Kết bài'),
        strips: [
            {
                en: 'Yours sincerely,',
                why: text(
                    '“Yours sincerely” ends a letter, not a report.',
                    '“Yours sincerely” là lời kết thư, không dùng cho bản tin.',
                ),
            },
            {
                en: 'That is why ducks swim.',
                why: text(
                    'Ducks again. The end should invite the listeners.',
                    'Lại vịt. Câu cuối nên mời người nghe tới.',
                ),
            },
            {
                en: 'We hope to see you there!',
                vi: 'Hẹn gặp bạn ở đó!',
                why: text(
                    'It invites everybody who listens: a good end for a report.',
                    'Mời người nghe tới: cách kết hợp với bản tin.',
                ),
                right: true,
            },
        ],
    },
];
/** The whole report, as Ms. Ngan reads it. */
export const report = slots.map(({ strips }) => {
    const { en, vi = '' } = strips.find(({ right }) => right)!;
    return ngan(en, vi);
});

/* Practice after a round that was lost */

const pick = (...ids: string[]): readonly Exercise[] => {
    const all = [one, two, three, four].flatMap(({ exercises }) => exercises);
    return ids.map((id) => all.find((each) => each.id === id)!);
};
export const practice: readonly (readonly Exercise[])[] = [
    pick('t4-1', 't4-5b', 't3-1'),
    pick('t2-2', 't2-4', 't2-7'),
    pick('t4-2', 't4-3', 't1-6a'),
];

/* What is written over the picture */

export const rounds: readonly { title: Text; how: Text }[] = [
    {
        title: text('Which one answers?', 'Câu nào trả lời?'),
        how: text(
            'The loudspeaker asks. Two sheets fall down: stand on the one that answers the question. A bright stripe on the floor: a paper plane is coming, step aside or hide behind the mast.',
            'Loa đọc câu hỏi, hai tờ giấy lớn rơi xuống. Đứng lên tờ trả lời đúng câu hỏi. Thấy vệt sáng trên sàn là máy bay giấy sắp lao tới: né sang bên, hoặc nấp sau cột.',
        ),
    },
    {
        title: text('The bridge of little words', 'Cầu từ nối'),
        how: text(
            'The floor has broken. Read the sentence, then jump (Space) to the slab whose word fits the gap. The others fold up.',
            'Sàn vỡ rồi. Đọc câu, rồi nhảy (Space) sang tấm có từ nối hợp với chỗ trống. Hai tấm kia sẽ gập lại.',
        ),
    },
    {
        title: text('Catch what answers', 'Nhặt ý'),
        how: text(
            'Six papers fly around. Three of them answer the question: catch them (E). The others bite.',
            'Sáu tờ giấy bay quanh cột. Ba tờ trả lời đúng câu hỏi: bắt lấy (E). Ba tờ lạc đề thì cắn.',
        ),
    },
];
export const LAST = text('Build the report', 'Ghép bản tin');

export const reasons = {
    late: text(
        'Time is up: the wind took the sheets. Read the question again.',
        'Hết giờ, gió cuốn mất giấy. Đọc lại câu hỏi nhé.',
    ),
    lateBridge: text(
        'Time is up: the slab shook. Read the sentence again.',
        'Hết giờ, tấm sàn rung lên. Đọc lại câu nhé.',
    ),
    lateFacts: text(
        'Time is up. What you have caught stays with you.',
        'Hết giờ. Những tờ đã bắt được thì vẫn còn.',
    ),
    hit: text(
        'A paper plane. When a bright stripe shows, step out of it, jump, or stand behind the mast.',
        'Trúng máy bay giấy. Thấy vệt sáng thì bước ra khỏi vệt, nhảy lên, hoặc đứng sau cột.',
    ),
};
export const titles = {
    hit: text('Hit!', 'Trúng rồi!'),
    late: text('Too late', 'Hết giờ'),
    old: text('The old news says', 'Bản tin cũ ghi'),
};
export const quests = {
    fight: text(
        "It is 8:30. Scribble holds the mast: no news at nine o'clock.",
        'Đã 8:30. Scribble giữ cột phát sóng: chín giờ sẽ không có tin.',
    ),
    build: text(
        "The storm is quiet here. The whole town waits for the nine o'clock news.",
        'Quanh cột bão đã lặng. Cả thị trấn đang đợi bản tin chín giờ.',
    ),
    end: text('The news is on the air.', 'Bản tin đã lên sóng.'),
};
export const goals = {
    ready: text('Get ready', 'Chuẩn bị'),
    listen: text('Listen to the question', 'Nghe câu hỏi'),
    stand: (n: number) =>
        text(
            `Stand on the sheet that answers · ${n}/3`,
            `Đứng lên tờ trả lời đúng · ${n}/3`,
        ),
    jump: (n: number) =>
        text(
            `Jump to the word that fits · ${n}/4`,
            `Nhảy sang từ nối đúng · ${n}/4`,
        ),
    catch: (n: number) =>
        text(
            `Catch three papers that answer · ${n}/3`,
            `Bắt ba tờ trả lời đúng · ${n}/3`,
        ),
    practise: text('Practise, then go on', 'Luyện ba câu rồi đánh tiếp'),
    mast: text('Go to the mast', 'Tới bên cột'),
    paste: (n: number) =>
        text(`Choose line ${n} of the report`, `Chọn câu ${n} của bản tin`),
    hear: text('Listen to the news', 'Nghe bản tin'),
    talk: text('Listen to Scribble', 'Nghe Scribble nói'),
    message: text('A message from Thu', 'Thu nhắn tới'),
    clock: text("Nine o'clock!", 'Chín giờ rồi!'),
    pick: text('Something fell out of the clock', 'Có gì rơi ra từ đồng hồ'),
    old: text('Listen to the old news', 'Nghe bản tin cũ'),
    ticket: text('Put the eight pieces together', 'Ghép tám mảnh vé'),
};
export const words = {
    take: text('Catch it', 'Bắt lấy'),
    build: text('Build the report', 'Ghép bản tin'),
    pick: text('Pick it up', 'Nhặt lên'),
};
export const grammar: readonly { title: Text; note: Text }[] = [
    {
        title: text('Does it answer?', 'Có trả lời không?'),
        note: text(
            'When: a time. Why: a reason. What will you be doing: something going on at that time. The same word in both is not yet an answer.',
            'When: thời gian. Why: lý do. What will you be doing: việc đang làm dở lúc đó. Chung một chữ chưa phải là trả lời.',
        ),
    },
    {
        title: text('Little words', 'Từ nối'),
        note: text(
            'because + reason · although + sentence, something unexpected · in order to + verb, a purpose · As a result, + what came of it.',
            'because + lý do · although + câu, điều bất ngờ · in order to + động từ, mục đích · As a result, + kết quả.',
        ),
    },
    {
        title: text('A report', 'Bản tin'),
        note: text(
            'What, when, where → First, → After that, → advice → goodbye. All of it about the question, and about what is still to come.',
            'Chuyện gì, khi nào, ở đâu → First, → After that, → lời khuyên → lời chào. Câu nào cũng đúng đề, và nói chuyện sắp tới.',
        ),
    },
];

/** What is said aloud, for the one who makes the voices. Sheets, slabs and strips are only read. */
export const spoken = {
    said,
    asks: asks.map(({ ask }) => ask),
    fair,
    report,
};
