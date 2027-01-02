/** All words of the boss. The English sentences are those of the script. */
import type { Line, Text } from '../../../../data/types';
import { ask, type Ask } from '../../place/ask';
import { lesson as one } from '../../lesson-1';
import { lesson as four } from '../../lesson-4';

const line =
    (who: Line['who']) =>
    (en: string, vi: string): Line => ({ who, en, vi });
const bu = line('bu');
const linh = line('linh');
const minh = line('minh');
const sau = line('sau');
const binh = line('binh');
const kiki = line('kiki');

export const said = {
    welcome: kiki(
        'Welcome! I know every answer!',
        'Chào mừng! Câu trả lời nào tôi cũng thuộc!',
    ),
    know: bu(
        'But do you know the questions?',
        'Nhưng bạn có hiểu câu hỏi không?',
    ),
    notMine: kiki(
        "That's not in my book!",
        'Câu đó không có trong sách của tôi!',
    ),
    empty: kiki(
        "I don't... I don't have a sentence for this.",
        'Tôi không... Tôi không có câu nào cho lúc này.',
    ),
    strange: kiki('That sounds strange.', 'Nghe lạ lắm.'),
    again: kiki('Could you say that again, please?', 'Bạn nói lại được không?'),
    notYours: bu(
        "That's not in your book!",
        'Câu đó đâu có trong sách của bạn!',
    ),
    lost: kiki('Very good! Next, please!', 'Rất tốt! Mời người tiếp theo!'),
    sorry: kiki(
        "I'm sorry. I can't read. I only remember.",
        'Tôi xin lỗi. Tôi không biết đọc. Tôi chỉ nhớ thôi.',
    ),
    too: binh(
        "And I didn't ask. I'm sorry, too.",
        'Còn bác thì không hỏi. Bác cũng xin lỗi.',
    ),
    study: linh(
        'Come and study with me. I always study at night.',
        'Tới học với mình đi. Tối nào mình cũng học.',
    ),
    dinner: sau(
        'Dinner is ready! Sit down, everybody.',
        'Cơm tối xong rồi! Ngồi xuống cả đi.',
    ),
    photos: bu(
        "My photos! But... this isn't a photo.",
        'Ảnh của mình! Nhưng... cái này đâu phải ảnh.',
    ),
    ticket: linh("It's a piece of a train ticket.", 'Một mảnh vé tàu.'),
    clock: bu(
        "There's a clock on the back. It has no hands.",
        'Mặt sau có cái đồng hồ. Nó không có kim.',
    ),
    train: binh(
        "Is that a train? We don't have a railway here!",
        'Tiếng tàu hoả à? Ở đây làm gì có đường ray!',
    ),
} as const satisfies Record<string, Line>;

export type Reply = { id: string; text: Text; because: Text };
const reply = (id: string, en: string, vi: string, because: string): Reply => ({
    id,
    text: { en, vi },
    because: { en: because, vi: because },
});

/* Round 1: about what can be seen right now */
export type SceneId = 'pot' | 'dance' | 'cat' | 'lamp';
export type Surprise = {
    id: SceneId;
    question: Line;
    look: Text;
    replies: readonly Reply[];
    answer: string;
};
export const surprises: readonly Surprise[] = [
    {
        id: 'pot',
        question: kiki('What is Mrs. Sau holding?', 'Bà Sáu đang cầm gì?'),
        look: {
            en: 'Look down at Mrs. Sau.',
            vi: 'Nhìn xuống sân rồi đáp đúng điều Kiki hỏi.',
        },
        answer: 'pot',
        replies: [
            reply(
                'home',
                'At home.',
                'Ở nhà.',
                '“At home” đáp cho “Where”. “What … holding” hỏi đang cầm cái gì.',
            ),
            reply(
                'pot',
                'A pot.',
                'Một cái nồi.',
                '“What is she holding?” hỏi đồ vật trên tay, nên chỉ cần nói tên đồ vật: “A pot”.',
            ),
            reply(
                'yes',
                'Yes, she is.',
                'Vâng, đúng vậy.',
                '“Yes, she is” đáp cho “Is she…?”. Có “What” ở đầu thì phải nói tên đồ vật.',
            ),
        ],
    },
    {
        id: 'dance',
        question: kiki('Is Minh sleeping?', 'Minh đang ngủ à?'),
        look: {
            en: 'Look down at Minh.',
            vi: 'Nhìn xem Minh đang làm gì, rồi nghe từ đầu câu hỏi.',
        },
        answer: 'dance',
        replies: [
            reply(
                'dance',
                "No, he's dancing.",
                'Không, anh ấy đang nhảy.',
                'Hỏi “Is he … -ing?” thì đáp bằng “is”: “he’s dancing”. Minh đang nhảy kìa.',
            ),
            reply(
                'does',
                'Yes, he does.',
                'Có.',
                'Hỏi “Is” thì không đáp “does”. Mà Minh cũng đâu có ngủ, anh ấy đang nhảy.',
            ),
            reply(
                'noon',
                'He sleeps until noon.',
                'Anh ấy ngủ tới trưa.',
                '“He sleeps until noon” là thói quen. “Is Minh sleeping?” hỏi ngay lúc này.',
            ),
        ],
    },
    {
        id: 'cat',
        question: kiki('Where is the cat?', 'Con mèo ở đâu?'),
        look: {
            en: 'Find the cat.',
            vi: 'Tìm con mèo dưới sân, rồi nói nó ở chỗ nào.',
        },
        answer: 'under',
        replies: [
            reply(
                'black',
                "It's black.",
                'Nó màu đen.',
                '“It’s black” nói màu gì. “Where” hỏi ở đâu.',
            ),
            reply(
                'on',
                'On the table.',
                'Ở trên bàn.',
                '“on” là ở trên mặt bàn. Con mèo ngồi bên dưới, nên dùng “under”.',
            ),
            reply(
                'under',
                'Under the table.',
                'Ở dưới gầm bàn.',
                '“Where” hỏi ở đâu, “under” là ở bên dưới: dưới gầm bàn.',
            ),
        ],
    },
    {
        id: 'lamp',
        question: kiki(
            'Does Linh live at number five?',
            'Linh sống ở số năm à?',
        ),
        look: {
            en: 'Which house has its light on?',
            vi: 'Nhìn xem nhà Linh số mấy đang sáng đèn.',
        },
        answer: 'no',
        replies: [
            reply(
                'isnt',
                "No, she isn't.",
                'Không.',
                '“isn’t” đáp cho “Is she…?”. Hỏi “Does” thì đáp “doesn’t”.',
            ),
            reply(
                'no',
                "No, she doesn't.",
                'Không.',
                'Hỏi “Does” thì đáp “doesn’t”. Đèn nhà Linh sáng ở số bảy, không phải số năm.',
            ),
            reply(
                'yes',
                'Yes, she does.',
                'Có.',
                'Linh sống ở số bảy, cửa nhà có số 7 đang sáng đèn. Số năm là nhà Bu.',
            ),
        ],
    },
];
export const surpriseOf = (id: SceneId) =>
    surprises.find((each) => each.id === id)!;

/* Round 2: a question that no page can answer */
export const book: readonly Line[] = [
    kiki("I'm fine, thank you.", 'Tôi khoẻ, cảm ơn.'),
    kiki('I live at number five.', 'Tôi sống ở số năm.'),
    kiki("I get up at six o'clock.", 'Tôi dậy lúc sáu giờ.'),
];
export type Trick = {
    id: string;
    /** `page` is the one of the book that answers it. Without one, Kiki is lost. */
    questions: readonly {
        id: string;
        text: Text;
        page?: number;
        because: Text;
    }[];
    stumbles: Line;
};
const question = (
    id: string,
    en: string,
    vi: string,
    because: string,
    page?: number,
) => ({ id, text: { en, vi }, page, because: { en: because, vi: because } });
export const tricks: readonly Trick[] = [
    {
        id: 't1',
        stumbles: kiki(
            "I'm fine, thank you... with salt?",
            'Tôi khoẻ, cảm ơn... chấm muối?',
        ),
        questions: [
            question(
                'how',
                'How are you?',
                'Bạn khoẻ không?',
                '“How are you?” hỏi thăm sức khoẻ, mà sách có sẵn “I’m fine, thank you”.',
                0,
            ),
            question(
                'where',
                'Where do you live?',
                'Bạn sống ở đâu?',
                '“Where do you live?” hỏi nơi ở, mà sách có sẵn “I live at number five”.',
                1,
            ),
            question(
                'eating',
                'What are you eating?',
                'Bạn đang ăn gì?',
                'câu này hỏi đang ăn gì lúc này. Trong sách không câu nào nói về đồ ăn.',
            ),
        ],
    },
    {
        id: 't2',
        stumbles: kiki("At six o'clock?", 'Lúc sáu giờ?'),
        questions: [
            question(
                'time',
                'What time do you get up?',
                'Bạn dậy lúc mấy giờ?',
                '“What time” hỏi giờ, mà sách có sẵn “I get up at six o’clock”.',
                2,
            ),
            question(
                'why',
                'Why are you shouting?',
                'Sao bạn la hét vậy?',
                '“Why” hỏi lý do. Trong sách không câu nào nói vì sao cả.',
            ),
            question(
                'today',
                'How are you today?',
                'Hôm nay bạn khoẻ không?',
                '“How are you today?” vẫn là hỏi thăm, mà sách có sẵn “I’m fine, thank you”.',
                0,
            ),
        ],
    },
    {
        id: 't3',
        stumbles: kiki('Number... five?', 'Số... năm?'),
        questions: [
            question(
                'friend',
                'Who is your best friend?',
                'Bạn thân nhất của bạn là ai?',
                '“Who” hỏi người nào. Trong sách không có tên ai hết.',
            ),
            question(
                'house',
                'Where is your house?',
                'Nhà bạn ở đâu?',
                '“Where is your house?” cũng là hỏi nơi ở, mà sách có sẵn “I live at number five”.',
                1,
            ),
            question(
                'wake',
                'When do you wake up?',
                'Bạn thức dậy lúc nào?',
                '“When do you wake up?” cũng là hỏi giờ dậy, mà sách có sẵn “I get up at six o’clock”.',
                2,
            ),
        ],
    },
];

/* Round 3: three roofs, three places on each */
export type SpotId =
    | 'tank'
    | 'top'
    | 'chimney'
    | 'between'
    | 'beside'
    | 'bench'
    | 'red'
    | 'behind'
    | 'blue';
export type Roof = {
    id: 'roof1' | 'roof2' | 'roof3';
    call: Line;
    right: SpotId;
    because: string;
    spots: readonly { id: SpotId; wrong?: string }[];
};
export const roofs: readonly Roof[] = [
    {
        id: 'roof1',
        call: minh("He's behind the water tank!", 'Nó ở sau bồn nước!'),
        right: 'tank',
        because: '“behind the water tank” là ở phía sau bồn nước.',
        spots: [
            { id: 'tank' },
            {
                id: 'top',
                wrong: 'thang này dẫn lên trên bồn nước: “on the tank”. Minh nói “behind”, phía sau.',
            },
            {
                id: 'chimney',
                wrong: 'đây là phía sau ống khói. Minh nói “the water tank”, cái bồn nước.',
            },
        ],
    },
    {
        id: 'roof2',
        call: linh(
            "He's hiding between the two big plants!",
            'Nó đang trốn giữa hai chậu cây to!',
        ),
        right: 'between',
        because:
            '“between the two big plants” là ở giữa hai chậu cây, mỗi bên một chậu.',
        spots: [
            { id: 'between' },
            {
                id: 'beside',
                wrong: 'đây chỉ là bên cạnh một chậu: “next to”. Linh nói “between the two”, giữa hai chậu.',
            },
            {
                id: 'bench',
                wrong: 'đây là phía sau cái ghế: “behind the bench”. Linh nói giữa hai chậu cây, “plants”.',
            },
        ],
    },
    {
        id: 'roof3',
        call: sau(
            "He's under the red blanket. It's moving!",
            'Nó ở dưới cái chăn đỏ. Cái chăn đang động đậy!',
        ),
        right: 'red',
        because:
            '“under the red blanket” là bên dưới cái chăn đỏ. Cái chăn còn đang động đậy nữa.',
        spots: [
            { id: 'red' },
            {
                id: 'behind',
                wrong: 'đây là phía sau cái chăn đỏ: “behind”. Bà Sáu nói “under”, bên dưới.',
            },
            {
                id: 'blue',
                wrong: 'đây là cái chăn xanh, “blue”. Bà Sáu nói “the red blanket”, chăn đỏ.',
            },
        ],
    },
];

/* Round 4: the first real sentence */
export type AskId = 'again' | 'feed';
const fish = four.exercises.find(({ id }) => id === 'h4-3')!;
export const asks: readonly Ask<AskId>[] = [
    ask({
        id: 'again',
        item: { en: 'For Kiki', vi: 'Câu dạy Kiki' },
        why: {
            en: 'Kiki did not understand. What can you politely say then?',
            vi: 'Kiki nghe không hiểu. Dạy nó câu lịch sự để nhờ người ta nói lại.',
        },
        meaning: 'Bạn nói lại được không?',
        pieces: ['again', 'could', 'that', 'please', 'say', 'you'],
        answer: ['could', 'you', 'say', 'that', 'again', 'please'],
        also: [
            ['could', 'you', 'please', 'say', 'that', 'again'],
            ['please', 'could', 'you', 'say', 'that', 'again'],
        ],
        reply: said.again,
        because: {
            en: '“Could you” asks politely, then comes the verb: say that again.',
            vi: '“Could you” là lời nhờ lịch sự, theo sau là động từ gốc “say”. Không hiểu thì cứ nhờ nói lại.',
        },
        otherwise: {
            line: said.strange,
            because: {
                en: 'Could, then you, then say, then that, then again.',
                vi: 'chưa thành lời nhờ. Thứ tự là: “Could”, rồi “you”, rồi “say that again”. “please” đứng cuối.',
            },
        },
        page: 1,
    }),
    // For practice, from lesson 4
    ask({
        id: 'feed',
        item: { en: 'Practice', vi: 'Luyện lại' },
        why: {
            en: 'Ask how often somebody feeds the fish.',
            vi: 'Hỏi: bạn cho cá ăn bao lâu một lần?',
        },
        meaning: 'Bạn cho cá ăn bao lâu một lần?',
        pieces: ['feed', 'do', 'how often', 'your fish', 'you'],
        answer: ['how often', 'do', 'you', 'feed', 'your fish'],
        reply: bu(
            'How often do you feed your fish?',
            'Bạn cho cá ăn bao lâu một lần?',
        ),
        because: { en: fish.why, vi: fish.why },
        otherwise: {
            line: bu('How often...', 'Bao lâu một lần...'),
            because: { en: fish.why, vi: fish.why },
        },
        page: 0,
    }),
];
/** How the sentence is written. The pieces have no commas. */
export const written = (text: string) =>
    text.replace(/ please\?$/, ', please?');

export type Free = { id: string; text: Text; reply: Line };
export const frees: readonly Free[] = [
    {
        id: 'like',
        text: { en: 'What do you like?', vi: 'Bạn thích gì?' },
        reply: kiki(
            'I like... mangoes. And singing.',
            'Tôi thích... xoài. Và ca hát.',
        ),
    },
    {
        id: 'friends',
        text: { en: 'Who are your friends?', vi: 'Bạn của bạn là ai?' },
        reply: kiki(
            "I don't have many. Are you my friend?",
            'Tôi không có nhiều. Bạn là bạn tôi nhé?',
        ),
    },
    {
        id: 'thinking',
        text: {
            en: 'What are you thinking about?',
            vi: 'Bạn đang nghĩ về gì?',
        },
        reply: kiki("I'm thinking about dinner.", 'Tôi đang nghĩ tới bữa tối.'),
    },
];

/* After a loss: three of the same kind, from the lessons */
export type Drill =
    | {
          kind: 'choose';
          prompt: string;
          vi: string;
          options: readonly string[];
          answer: string;
          why: string;
      }
    | { kind: 'build' };
function drill(id: string): Drill {
    const own = [...one.exercises, ...four.exercises].find(
        (each) => each.id === id,
    )!;
    if (own.type === 'choice')
        return {
            kind: 'choose',
            prompt: own.prompt.en,
            vi: own.prompt.vi,
            options: own.options,
            answer: own.options[own.answer],
            why: own.why,
        };
    if (own.type === 'match')
        return {
            kind: 'choose',
            prompt: own.start,
            vi: own.ask?.vi ?? own.start,
            options: own.options,
            answer: own.answers[0],
            why: own.why,
        };
    return { kind: 'build' };
}
export const drills: Record<'r1' | 'r2', readonly Drill[]> = {
    r1: ['h1-2', 'h4-2', 'h4-6'].map(drill),
    r2: ['h4-1', 'h4-3', 'h4-4'].map(drill),
};

/* What a round wants, before it begins */
export const rules: Record<
    'r1' | 'r2',
    { title: Text; steps: readonly Text[] }
> = {
    r1: {
        title: {
            en: 'Round 1: surprise questions',
            vi: 'Hiệp 1: Câu hỏi bất ngờ',
        },
        steps: [
            {
                en: 'Kiki asks about the people in the yard, right now. Look, then answer.',
                vi: 'Kiki hỏi về người dưới sân ngay lúc này. Nhìn cho kỹ rồi đáp.',
            },
            {
                en: 'Then seeds fall. Run out of the dark shadows.',
                vi: 'Sau đó hạt dưa rơi xuống. Chạy ra khỏi những bóng tròn sẫm.',
            },
            {
                en: 'The lid of the pot holds three times.',
                vi: 'Cái vung nồi của bà Sáu đỡ được ba lần.',
            },
        ],
    },
    r2: {
        title: {
            en: 'Round 2: not in the book',
            vi: 'Hiệp 2: Câu hỏi không có trong sách',
        },
        steps: [
            {
                en: 'Only three sentences are left in the book. You can read them all.',
                vi: 'Sách của Kiki chỉ còn ba câu. Bạn đọc được cả ba.',
            },
            {
                en: 'Ask a question that none of the three can answer.',
                vi: 'Chọn câu hỏi mà cả ba câu đó đều không trả lời được.',
            },
            {
                en: 'If the book has an answer, Kiki throws seeds.',
                vi: 'Hỏi trúng câu có sẵn thì Kiki đáp trơn tru rồi ném hạt dưa.',
            },
        ],
    },
};
export const grammar = [
    {
        title: {
            en: 'What does the question want?',
            vi: 'Câu hỏi muốn biết gì?',
        },
        note: {
            en: 'What: a thing. Who: a person. Where: a place. When: a time. Why: a reason. Is and Does: yes or no.',
            vi: 'What hỏi cái gì, Who hỏi ai, Where hỏi ở đâu, When hỏi lúc nào, Why hỏi vì sao. Is, Does thì đáp có hoặc không.',
        },
    },
    {
        title: { en: 'You do not understand?', vi: 'Nghe không hiểu thì sao?' },
        note: {
            en: 'Could you say that again, please? Could you, then the plain verb.',
            vi: 'Could you say that again, please? Mở đầu bằng Could you, rồi tới động từ gốc, please đứng cuối.',
        },
    },
    {
        title: { en: 'Where?', vi: 'Ở chỗ nào?' },
        note: {
            en: 'behind the tank, on the table, under the blanket, between two plants, next to one plant',
            vi: 'behind: phía sau. on: ở trên. under: bên dưới. between: ở giữa hai vật. next to: bên cạnh.',
        },
    },
] as const;
