/** All words of chapter 4. The English sentences are those of the script. */
import type { Line, Text } from '../../../../data/types';
import { ask, type Ask } from '../../place/ask';

const line =
    (who: Line['who']) =>
    (en: string, vi: string): Line => ({ who, en, vi });
const bu = line('bu');
const linh = line('linh');
const minh = line('minh');
const sau = line('sau');
const kiki = line('kiki');

export const said = {
    third: sau(
        "Go away! You're the third Bu today.",
        'Đi đi! Cháu là Bu thứ ba hôm nay rồi.',
    ),
    real: bu("But I'm the real Bu!", 'Nhưng cháu là Bu thật mà!'),
    anybody: sau(
        'Anybody can say that. Answer my question.',
        'Ai chẳng nói thế được. Trả lời câu hỏi của bà đi.',
    ),
    you: sau("It's you! Come in.", 'Đúng là cháu rồi! Vào đi.'),
    friends: minh(
        'Only my real friends know that!',
        'Chỉ bạn thật mới biết chuyện đó!',
    ),
    listens: linh(
        'Hi, Bu! Kiki never listens to the question.',
        'Chào Bu! Kiki có bao giờ nghe câu hỏi đâu.',
    ),
    look: linh(
        "Look! He's sitting on your last box!",
        'Nhìn kìa! Nó đang ngồi trên thùng cuối cùng của cậu!',
    ),
    help: kiki("Help! It's moving!", 'Cứu! Nó đang chạy!'),
    photos: bu('My photos are in that box!', 'Ảnh của mình ở trong thùng đó!'),
    fine: kiki("I'm fine, thank you! And you?", 'Tôi khoẻ, cảm ơn! Còn bạn?'),
    six: kiki(
        "I get up at six o'clock! I live at number five!",
        'Tôi dậy lúc sáu giờ! Tôi sống ở số năm!',
    ),
    five: bu(
        "No, I live at number five. You don't understand me, do you?",
        'Không, mình mới sống ở số năm. Bạn không hiểu mình, đúng không?',
    ),
    roof: kiki(
        'I know one hundred sentences! Try me! On the roof!',
        'Tôi thuộc một trăm câu! Thử đi! Lên sân thượng!',
    ),
    /** The voice of the false Bu, when you wait too long. */
    parrot: kiki("I'm fine, thank you!", 'Tôi khoẻ, cảm ơn!'),
} as const satisfies Record<string, Line>;

/* The three doors */
export type DoorId = 'sau' | 'minh' | 'linh';
export type CatScene = 'sleep' | 'eat' | 'ball';
export const SCENES: readonly CatScene[] = ['sleep', 'eat', 'ball'];
export type Reply = { id: string; text: Text; because: Text };
export type DoorTalk = {
    question: Line;
    hm: Line;
    why: Text;
    replies: readonly Reply[];
    right: (scene: CatScene) => string;
};
const hm = (say: (en: string, vi: string) => Line) =>
    say('Hm. Kiki says things like that.', 'Hừm. Kiki hay nói kiểu đó lắm.');
const doing =
    '“What’s the cat doing?” hỏi lúc này, nên đáp bằng “It’s …ing”, đúng điều đang thấy.';
export const doors: Record<DoorId, DoorTalk> = {
    sau: {
        question: sau(
            "Look through my window. What's the cat doing?",
            'Nhìn qua cửa sổ nhà bà. Con mèo đang làm gì?',
        ),
        hm: hm(sau),
        why: {
            en: 'Look at the window and answer her question.',
            vi: 'Nhìn vào cửa sổ rồi đáp đúng câu bà vừa hỏi.',
        },
        right: (scene) => scene,
        replies: [
            {
                id: 'sleep',
                text: { en: "It's sleeping.", vi: 'Nó đang ngủ.' },
                because: { en: doing, vi: `“sleeping” là đang ngủ. ${doing}` },
            },
            {
                id: 'eat',
                text: { en: "It's eating.", vi: 'Nó đang ăn.' },
                because: { en: doing, vi: `“eating” là đang ăn. ${doing}` },
            },
            {
                id: 'ball',
                text: {
                    en: "It's playing with a ball.",
                    vi: 'Nó đang chơi bóng.',
                },
                because: {
                    en: doing,
                    vi: `“playing with a ball” là đang chơi bóng. ${doing}`,
                },
            },
        ],
    },
    minh: {
        question: minh('What do I do at weddings?', 'Mình làm gì ở đám cưới?'),
        hm: hm(minh),
        why: {
            en: 'He asks about a habit. What did you hear this morning?',
            vi: 'Minh hỏi một việc vẫn hay làm. Nhớ lại chuyện sáng nay.',
        },
        right: () => 'guitar',
        replies: [
            {
                id: 'sleeping',
                text: { en: "You're sleeping.", vi: 'Anh đang ngủ.' },
                because: {
                    en: 'That is about now. He asked “do I do”.',
                    vi: '“You’re sleeping” là việc đang làm lúc này. Minh hỏi “What do I do”: việc vẫn hay làm.',
                },
            },
            {
                id: 'guitar',
                text: { en: 'You play the guitar.', vi: 'Anh chơi ghi-ta.' },
                because: {
                    en: 'A question with “do”, an answer with a plain verb.',
                    vi: 'hỏi “What do I do…?” là hỏi thói quen, nên đáp bằng động từ gốc: “You play”.',
                },
            },
            {
                id: 'where',
                text: { en: 'At weddings.', vi: 'Ở đám cưới.' },
                because: {
                    en: 'That says where. He asked what.',
                    vi: '“At weddings” nói ở đâu, mà Minh đã biết rồi. Minh hỏi “What”: làm gì.',
                },
            },
        ],
    },
    linh: {
        question: linh(
            'How often do I feed my fish?',
            'Mình cho cá ăn bao lâu một lần?',
        ),
        hm: hm(linh),
        why: {
            en: 'Listen to the first words of the question.',
            vi: 'Nghe mấy từ đầu câu để biết Linh hỏi điều gì.',
        },
        right: () => 'morning',
        replies: [
            {
                id: 'tank',
                text: { en: 'In the tank.', vi: 'Trong bể.' },
                because: {
                    en: 'That says where. “How often” asks how many times.',
                    vi: '“In the tank” đáp cho “Where”. Linh hỏi “How often”: bao lâu một lần.',
                },
            },
            {
                id: 'yes',
                text: { en: 'Yes, you do.', vi: 'Có, cậu có.' },
                because: {
                    en: 'Yes and no answer “Do I…?”. She asked “How often…?”.',
                    vi: '“Yes, you do” đáp cho câu hỏi “Do I…?”. Có “How often” ở đầu thì phải nói mấy lần.',
                },
            },
            {
                id: 'morning',
                text: { en: 'Every morning.', vi: 'Mỗi sáng.' },
                because: {
                    en: '“How often” asks how many times: every morning.',
                    vi: '“How often” hỏi bao lâu một lần: “Every morning”. Linh đã kể lúc đặt bể cá lên bàn.',
                },
            },
        ],
    },
};

/* The cart */
export type RoadId = 'R1' | 'R2' | 'R3' | 'R4' | 'R5' | 'R6';
export type RoadQuestion = {
    id: RoadId;
    question: Line;
    answers: readonly { text: string; because: string }[];
};
/** The first answer is the right one. The lanes change places. */
export const road: readonly RoadQuestion[] = [
    {
        id: 'R1',
        question: kiki('Where does Linh live?', 'Linh sống ở đâu?'),
        answers: [
            {
                text: 'At number seven.',
                because: '“Where” hỏi ở đâu: “At number seven”, ở số bảy.',
            },
            {
                text: "At seven o'clock.",
                because:
                    '“At seven o’clock” là lúc bảy giờ, đáp cho “When”. “Where” hỏi ở đâu.',
            },
            {
                text: 'To school.',
                because:
                    '“To school” là tới trường, đáp cho “Where does she go?”. Câu này hỏi sống ở đâu: “live”.',
            },
        ],
    },
    {
        id: 'R2',
        question: kiki('What are you doing?', 'Bạn đang làm gì?'),
        answers: [
            {
                text: "I'm running after you!",
                because:
                    '“are you doing” hỏi lúc này: “I’m running after you”, mình đang đuổi theo bạn.',
            },
            {
                text: 'I run every day.',
                because:
                    '“I run every day” là thói quen. “What are you doing?” hỏi lúc này đang làm gì.',
            },
            {
                text: 'At number five.',
                because:
                    '“At number five” nói ở đâu. “What are you doing?” hỏi đang làm gì.',
            },
        ],
    },
    {
        id: 'R3',
        question: kiki('Does Minh often cook?', 'Minh có hay nấu ăn không?'),
        answers: [
            {
                text: "No, he doesn't.",
                because: 'Hỏi bằng “Does” thì đáp bằng “doesn’t”.',
            },
            {
                text: "No, he isn't.",
                because:
                    '“isn’t” đáp cho câu hỏi “Is he…?”. Hỏi “Does” thì đáp “doesn’t”.',
            },
            {
                text: 'Yes, he is.',
                because:
                    'Hỏi “Does” thì không đáp “is”. Mà Minh cũng đâu có hay nấu ăn.',
            },
        ],
    },
    {
        id: 'R4',
        question: kiki('Who plays the guitar?', 'Ai chơi ghi-ta?'),
        answers: [
            {
                text: 'Minh does.',
                because:
                    '“Who” hỏi người nào, “plays” thì đáp bằng “does”: “Minh does”.',
            },
            {
                text: 'Minh is.',
                because:
                    'Đúng người rồi, nhưng hỏi “plays” thì đáp “does”. “is” dành cho “Who is playing?”.',
            },
            {
                text: 'Yes, he does.',
                because:
                    '“Who” hỏi ai, nên phải nói tên người, không đáp “Yes” được.',
            },
        ],
    },
    {
        id: 'R5',
        question: kiki('Is it raining now?', 'Trời đang mưa không?'),
        answers: [
            {
                text: "No, it isn't.",
                because:
                    'Hỏi bằng “Is” thì đáp bằng “isn’t”. Trời đang tạnh mà.',
            },
            {
                text: "No, it doesn't.",
                because:
                    '“doesn’t” đáp cho câu hỏi “Does it…?”. Hỏi “Is it…?” thì đáp “isn’t”.',
            },
            {
                text: 'Yes, it does.',
                because:
                    'Hỏi “Is” thì không đáp “does”. Mà trời cũng đâu có mưa.',
            },
        ],
    },
    {
        id: 'R6',
        question: kiki(
            'How often does Mrs. Sau cook rice?',
            'Bà Sáu nấu xôi bao lâu một lần?',
        ),
        answers: [
            {
                text: 'Every morning.',
                because:
                    '“How often” hỏi bao lâu một lần: “Every morning”, sáng nào cũng nấu.',
            },
            {
                text: 'In the kitchen.',
                because:
                    '“In the kitchen” đáp cho “Where”. “How often” hỏi bao lâu một lần.',
            },
            {
                text: "She's cooking rice.",
                because:
                    'Câu này nói việc đang làm lúc này. “How often” hỏi bao lâu một lần.',
            },
        ],
    },
];

export type ForkId = 'F1' | 'F2' | 'F3';
export type Side = 'left' | 'right';
export type Fork = {
    id: ForkId;
    call: Line;
    right: Side;
    left: Text;
    rightWay: Text;
    because: string;
    wrong: string;
};
export const forks: readonly Fork[] = [
    {
        id: 'F1',
        call: minh(
            "It's going under the washing line, not past the well!",
            'Nó đang chạy dưới dây phơi, không qua giếng đâu!',
        ),
        right: 'right',
        left: { en: 'the well', vi: 'cái giếng' },
        rightWay: { en: 'the washing line', vi: 'dây phơi đồ' },
        because:
            '“under the washing line” là bên dưới dây phơi; “not past the well”: không đi ngang giếng.',
        wrong: 'ngõ cụt! Minh nói “not past the well”, không đi ngang qua giếng. Lối đúng là “under the washing line”.',
    },
    {
        id: 'F2',
        call: sau(
            'Down the steps! Next to the mango tree!',
            'Xuống bậc thang! Cạnh cây xoài!',
        ),
        right: 'left',
        left: { en: 'steps, a mango tree', vi: 'bậc thang, cây xoài' },
        rightWay: { en: 'a path, a bicycle', vi: 'lối dốc, xe đạp' },
        because:
            '“down the steps” là xuống bậc thang, “next to the mango tree” là ngay cạnh cây xoài.',
        wrong: 'ngõ cụt! Bà Sáu nói “the steps”, bậc thang, “next to the mango tree”, cạnh cây xoài.',
    },
    {
        id: 'F3',
        call: linh(
            'Not through the gate! Along the wall!',
            'Đừng qua cổng! Đi dọc bức tường!',
        ),
        right: 'right',
        left: { en: 'the gate', vi: 'cái cổng' },
        rightWay: { en: 'the wall', vi: 'bức tường' },
        because:
            '“along the wall” là chạy dọc theo tường; “not through the gate”: đừng chui qua cổng.',
        wrong: 'ngõ cụt! Linh nói “Not through the gate”, đừng qua cổng. “Along the wall” là chạy dọc bức tường.',
    },
];

/* Kiki in the box */
export type AskId = 'why' | 'know';
const next = {
    line: kiki('Very good! Next question!', 'Rất tốt! Câu tiếp theo!'),
};
export const asks: readonly Ask<AskId>[] = [
    ask({
        id: 'why',
        item: { en: 'Kiki in the box', vi: 'Kiki trong thùng' },
        why: {
            en: 'It sits in the box, with the lid on. Ask why.',
            vi: 'Nó đang ngồi trong thùng, đậy nắp kín. Hỏi vì sao nó đang trốn.',
        },
        meaning: 'Sao bạn đang trốn vậy?',
        pieces: ['hide', 'are', 'why', 'hiding', 'you', 'do'],
        answer: ['why', 'are', 'you', 'hiding'],
        reply: said.fine,
        because: {
            en: 'It is hiding right now: are you hiding.',
            vi: 'Nó đang trốn ngay lúc này nên dùng “are you hiding”. Từ hỏi “Why” đứng đầu.',
        },
        near: [
            {
                says: 'Why do you hide?',
                line: kiki('Number five! Number one!', 'Số năm! Số một!'),
                because: {
                    en: 'Good English, but it asks about a habit. It is hiding right now.',
                    vi: '“Why do you hide?” hỏi thói quen hay trốn. Nó đang trốn ngay lúc này mà: “are you hiding”. Không tính là sai.',
                },
            },
        ],
        otherwise: {
            ...next,
            because: {
                en: 'Why, then are, then you, then the verb with -ing.',
                vi: 'chưa thành câu hỏi. Thứ tự là: “Why”, rồi “are”, rồi “you”, rồi động từ thêm “-ing”.',
            },
        },
        page: 0,
    }),
    ask({
        id: 'know',
        item: { en: 'Does it understand?', vi: 'Nó có hiểu không?' },
        why: {
            en: 'It never answers the question. Ask whether it understands Bu.',
            vi: 'Hỏi một đằng nó đáp một nẻo. Hỏi xem nó có hiểu Bu nói không.',
        },
        meaning: 'Bạn có hiểu mình nói không?',
        pieces: ['me', 'do', 'are', 'understand', 'you', 'understanding'],
        answer: ['do', 'you', 'understand', 'me'],
        reply: said.six,
        because: {
            en: '“understand” is a state, so it takes “do”, not -ing.',
            vi: '“understand” chỉ trạng thái, không thêm “-ing”, nên hỏi bằng “Do you”.',
        },
        near: [
            {
                says: 'Are you understanding me?',
                line: kiki("Yes, I am! No, I'm not!", 'Có! Không!'),
                because: {
                    en: 'know, want, like, understand take no -ing.',
                    vi: 'các từ “know, want, like, understand” không thêm “-ing”. Hỏi bằng “Do you understand…”.',
                },
            },
        ],
        otherwise: {
            ...next,
            because: {
                en: 'Do, then you, then the verb, then me.',
                vi: 'chưa thành câu hỏi. Thứ tự là: “Do”, rồi “you”, rồi động từ, rồi “me”.',
            },
        },
        page: 2,
    }),
];
/** Correct, only not about now: nothing is counted. */
export const isFree = (said: string) => said === 'Why do you hide?';

export const tip: Text = {
    en: 'Listen to the first words of a question: they say what the answer must be.',
    vi: 'Cửa nào cũng đóng vì Kiki giả giọng Bu. Nghe kỹ mấy từ đầu của câu hỏi, rồi đáp đúng điều được hỏi: đó là thứ Kiki không làm được.',
};
export const grammar = [
    {
        title: { en: 'Now or always?', vi: 'Lúc này hay luôn luôn?' },
        note: {
            en: 'What are you doing? I’m running. What do you do at weddings? I play the guitar.',
            vi: 'What are you doing? hỏi lúc này, đáp I’m running. What do you do…? hỏi thói quen, đáp I play.',
        },
    },
    {
        title: { en: 'Short answers', vi: 'Câu đáp ngắn' },
        note: {
            en: 'Does he…? No, he doesn’t. Is it…? No, it isn’t. Who plays…? Minh does.',
            vi: 'Hỏi do, does thì đáp do, does. Hỏi am, is, are thì đáp am, is, are. Who hỏi người: Minh does.',
        },
    },
    {
        title: {
            en: 'Where, when, how often?',
            vi: 'Ở đâu, lúc nào, bao lâu một lần?',
        },
        note: {
            en: 'Where: at number seven. When: at seven o’clock. How often: every morning. know, want, like, understand never take -ing.',
            vi: 'Where: ở đâu. When: lúc nào. How often: bao lâu một lần. Các từ know, want, like, understand không thêm -ing.',
        },
    },
] as const;
