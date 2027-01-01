/** What is said, asked and written in the theatre. Everything about the culprit comes from `data/culprit.ts`. */
import { BLAMED, NAMES } from '../../../data/cast';
import { CONFESSION, DEDUCTIONS, FOX_READS } from '../../../data/culprit';
import { ending } from '../../../data/story';
import type { Line, Suspect, Text } from '../../../data/types';
import { SUSPECTS } from '../../../data/types';
import type { Fork } from '../../engine/forks';
import type { Question } from '../../logic/sentence';

const line = (who: Line['who'], en: string, vi: string): Line => ({
    who,
    en,
    vi,
});
const bu = (en: string, vi: string) => line('bu', en, vi);
const fox = (en: string, vi: string) => line('fox', en, vi);

/* The way in */

export type HideId = 'boxes' | 'costumes' | 'moon' | 'horse' | 'tree';
/**
 * What the Fox calls them, where there are two next to each other. Only in English: it is how you
 * know where the light goes.
 */
export const looksBehind: Record<Exclude<HideId, 'boxes'>, Line> = {
    costumes: fox(
        "Hmm. I'll look behind the costumes!",
        'Hừm. Ta soi sau dãy trang phục!',
    ),
    moon: fox("Hmm. I'll look behind the moon!", 'Hừm. Ta soi sau mặt trăng!'),
    horse: fox(
        'What was that? Behind the horse!',
        'Tiếng gì thế? Sau con ngựa!',
    ),
    tree: fox('What was that? Behind the tree!', 'Tiếng gì thế? Sau cái cây!'),
};

/* The three cards */

/** The unsigned note and the shoes prove nothing. */
export const PROOFS = ['shoes', 'paper', 'note', 'camera'] as const;
export type ProofId = (typeof PROOFS)[number];
export const isProof = (id: ProofId) => id === 'paper' || id === 'camera';

const party = ending('nam');
export const said = {
    bell: bu(
        "Nine o'clock. The back door. This is it.",
        '9 giờ. Cửa sau. Đây rồi.',
    ),
    come: fox(
        'Correct! Come in, little rabbit... if you dare.',
        'Đúng rồi! Vào đi, thỏ con... nếu dám.',
    ),
    lights: fox(
        'Somebody is in my theatre. Lights!',
        'Có kẻ vào nhà hát của ta. Bật đèn soi!',
    ),
    caught: fox(
        'Hee hee hee! I can see your ears!',
        'Hi hi hi! Ta thấy tai ngươi rồi nhé!',
    ),
    empty: fox('Nobody? Strange...', 'Không có ai à? Lạ thật...'),
    place: bu(
        'Candles... balloons... What is this place?',
        'Nến... bóng bay... Chỗ này là chỗ gì vậy?',
    ),

    welcome: fox(
        'Welcome, detective! I have three cards. Nobody has ever got past the third one.',
        'Chào mừng thám tử! Ta có ba lá bài. Chưa ai qua được lá thứ ba.',
    ),
    first: fox(
        'Card one! I will read what somebody said. Which part did I change?',
        'Lá thứ nhất! Ta đọc lại lời một người. Ta đã đổi chỗ nào?',
    ),
    true: fox(
        'That part is true! Listen again.',
        'Chỗ đó đúng mà! Nghe lại đi.',
    ),
    ears: fox(
        'Hm! Good ears. Card number two.',
        'Hừ! Tai thính đấy. Lá thứ hai.',
    ),
    second: fox(
        "Who took it? Show me, don't tell me!",
        'Ai lấy? Cho ta xem, đừng kể!',
    ),
    nobody: fox(
        'Who wrote it? Nobody knows... hee hee.',
        'Ai viết? Chẳng ai biết... hi hi.',
    ),
    wet: fox('All three have wet shoes!', 'Cả ba người đều ướt giày!'),
    half: fox("That's only one. I want two!", 'Mới có một. Ta muốn hai cơ!'),
    third: fox(
        'No! Not my second card! Now you will see my last one!',
        'Không! Lá thứ hai của ta! Giờ thì xem lá cuối cùng đây!',
    ),
    tick: fox(
        'Tick-tock, detective! Tick-tock!',
        'Tích tắc, thám tử! Tích tắc!',
    ),
    lost: fox(
        'Hee hee hee! Curtain! Shall we start that part again?',
        'Hi hi hi! Hạ màn! Diễn lại đoạn đó nhé?',
    ),
    impossible: fox(
        'Impossible! Nobody has ever got past my third card!',
        'Không thể nào! Chưa ai qua được lá thứ ba của ta!',
    ),

    box: bu('My parcel! Stop!', 'Gói hàng của mình! Đứng lại!'),
    dead: bu(
        'A puppet! He tricked me. I have to go back.',
        'Con rối! Mình bị lừa rồi. Phải quay lại.',
    ),
    tease: fox('Wrong way, detective! Hee hee!', 'Nhầm đường rồi! Hi hi!'),
    slow: fox('Too slow, little rabbit!', 'Chậm quá, thỏ con!'),
    tell: fox(
        'All right, detective. Tell them what happened.',
        'Được rồi, thám tử. Kể cho mọi người nghe đi.',
    ),
    told: bu('You could have just told me!', 'Cứ nói với mình là được mà!'),
    dark: bu('Hey! Who turned off the lights?', 'Ơ! Ai tắt đèn vậy?'),

    surprise: party.party.lines[0],
    bow: party.party.lines[1],
    forMe: party.party.lines[2],
    hat: party.box.lines[0],
    order: party.ticket.lines[0],
    notMe: party.ticket.lines[1],
    who: party.ticket.lines[2],
} satisfies Record<string, Line>;

/** What the others say when you go to them at the party. */
export const guests = {
    vendor: line(
        'vendor',
        'I made noodles for everybody!',
        'Cô nấu mì cho cả xóm đây!',
    ),
    auntie: line(
        'auntie',
        'Do you know what time it is? Party time!',
        'Có biết mấy giờ rồi không hả? Giờ mở tiệc!',
    ),
    uncle: line(
        'uncle',
        'Next time, knock on the right door!',
        'Lần sau nhớ gõ đúng cửa nhé!',
    ),
    lan: line(
        'lan',
        'I had to carry forty balloons in the rain!',
        'Mình phải xách bốn mươi quả bóng dưới mưa đấy!',
    ),
    nam: line(
        'nam',
        "I ran away because I can't keep a secret!",
        'Mình chạy vì mình không giữ được bí mật!',
    ),
    hoa: line(
        'hoa',
        'Now you know why I asked about your bedtime!',
        'Giờ thì biết vì sao cô hỏi giờ đi ngủ rồi nhé!',
    ),
    tu: line(
        'tu',
        'It was not the wind. It was my piano!',
        'Không phải gió đâu. Chú đánh đàn đấy!',
    ),
    fox: line(
        'fox',
        'Did you like my cards? I have fifty-two more.',
        'Thích mấy lá bài của ta không? Còn năm mươi hai lá nữa.',
    ),
} satisfies Record<string, Line>;
export type GuestId = keyof typeof guests;

/** The one you put into the light by mistake holds up a paper that fits. */
export const notMe: Record<Suspect, Line> = {
    nam: line(
        'nam',
        "It wasn't me. Read my message!",
        'Không phải mình. Đọc tin nhắn của mình đi!',
    ),
    hoa: line(
        'hoa',
        "It wasn't me. Read my bill!",
        'Không phải cô. Đọc hoá đơn của cô đi!',
    ),
    tu: line(
        'tu',
        "It wasn't me. Read my gate book!",
        'Không phải chú. Đọc sổ cổng của chú đi!',
    ),
};
export const gasp: Record<Suspect, Line> = {
    nam: line('nam', 'Uh-oh.', 'Thôi chết.'),
    hoa: line('hoa', 'Oh dear.', 'Ôi trời.'),
    tu: line('tu', 'Oh no.', 'Ôi không.'),
};
export const confession = (culprit: Suspect) => CONFESSION[culprit];
export const reads = (culprit: Suspect) => FOX_READS[culprit];
export const claims = (culprit: Suspect) =>
    fox(
        `The note says it was ${NAMES[BLAMED[culprit]]}!`,
        `Tờ giấy ghi là ${NAMES[BLAMED[culprit]]}!`,
    );

/* The chase */

export type Way =
    'blueCurtain' | 'redCurtain' | 'redDoor' | 'stairs' | 'arch' | Behind;
type Behind = 'piano' | 'drums' | 'bass';
export const forks: readonly Fork<Way>[] = [
    {
        call: line(
            'hoa',
            'He went through the door that has a red curtain!',
            'Nó chạy qua cánh cửa có rèm đỏ!',
        ),
        right: 'redCurtain',
        wrong: ['blueCurtain', 'redDoor'],
    },
    {
        call: line(
            'tu',
            "He can't have gone upstairs. The stairs are broken!",
            'Nó không thể đã lên lầu. Cầu thang gãy rồi!',
        ),
        right: 'arch',
        wrong: ['stairs'],
    },
    {
        call: line(
            'nam',
            'He must have gone behind the piano. I can hear the keys!',
            'Nó hẳn đã chui ra sau đàn piano. Mình nghe tiếng phím!',
        ),
        right: 'piano',
        wrong: ['drums', 'bass'],
    },
];

/* The sentences */

export const QUESTIONS = ['door', 'clear', 'tell'] as const;
export type QuestionId = (typeof QUESTIONS)[number];
type Ask = Question<QuestionId> & {
    /** What is said in the end, when that is more than the pieces. */
    full?: Text;
};

const door: Ask = {
    id: 'door',
    item: { en: 'the password', vi: 'mật khẩu' },
    why: {
        en: 'What did the caller say about tonight?',
        vi: 'Người gọi đã dặn gì cho tối nay? Kể lại.',
    },
    meaning: 'Người gọi nói mọi thứ phải xong trước 9 giờ.',
    start: 'The caller said that everything',
    rest: 'be ready by nine.',
    end: '.',
    pieces: ['have to', 'had to', 'must to', 'has to'],
    answer: ['had to'],
    // Still true while it is told
    also: [['has to']],
    reply: said.come,
    wrong: [
        {
            piece: 'have to',
            line: fox(
                'Everything HAVE to? Even the door is laughing.',
                'Everything HAVE to á? Cánh cửa cũng phải bật cười.',
            ),
        },
        {
            piece: 'must to',
            line: fox(
                'Must TO? To where? The door stays shut!',
                'Must TO á? Đi đâu? Cửa vẫn đóng!',
            ),
        },
    ],
    page: 0,
};

const clear = (culprit: Suspect): Ask => {
    const full = DEDUCTIONS[culprit][2];
    const name = NAMES[BLAMED[culprit]];
    return {
        id: 'clear',
        item: { en: 'the note', vi: 'tờ giấy' },
        why: {
            en: 'Answer the Fox. Your notebook knows where they were.',
            vi: 'Bác lời Cáo: lúc 8:12 người đó có ở cửa không?',
        },
        meaning: full.vi,
        full,
        end: '.',
        pieces: [
            'must have been',
            name,
            "can't be",
            'at the door at 8:12',
            "can't have been",
        ],
        answer: [name, "can't have been", 'at the door at 8:12'],
        reply: said.impossible,
        wrong: [
            {
                piece: 'must have been',
                line: fox(
                    'Thank you! You agree with me!',
                    'Cảm ơn! Ngươi đồng ý với ta rồi!',
                ),
            },
            {
                piece: "can't be",
                line: fox(
                    "Now? Of course not. They're standing here now! I said 8:12!",
                    'Bây giờ á? Dĩ nhiên. Họ đang đứng đây mà! Ta nói lúc 8:12 cơ!',
                ),
            },
            {
                line: fox(
                    'Is that a sentence or a salad?',
                    'Đó là câu nói hay là món gỏi vậy?',
                ),
            },
        ],
        page: 2,
    };
};

const tell = (culprit: Suspect): Ask => {
    const name = NAMES[culprit];
    return {
        id: 'tell',
        item: { en: '8:12', vi: '8:12' },
        why: {
            en: 'Who took the parcel? You have the proof.',
            vi: 'Ai hẳn đã lấy gói hàng? Kể cho cả xóm nghe.',
        },
        meaning: `${name} hẳn đã lấy gói hàng.`,
        end: '.',
        pieces: [
            NAMES.hoa,
            'taken',
            'must have',
            NAMES.tu,
            'take',
            'the parcel',
            NAMES.nam,
            "can't have",
        ],
        answer: [name, 'must have', 'taken', 'the parcel'],
        reply: CONFESSION[culprit][0],
        wrong: [
            ...SUSPECTS.filter((who) => who !== culprit).map((who) => ({
                piece: NAMES[who],
                line: line(
                    who,
                    'Me? But my paper fits my story!',
                    'Tôi á? Giấy của tôi khớp với lời tôi kể mà!',
                ),
            })),
            {
                piece: "can't have",
                line: fox(
                    "Can't have? Then the parcel walked away by itself?",
                    'Không thể đã á? Vậy gói hàng tự đi chắc?',
                ),
            },
            {
                piece: 'take',
                line: fox(
                    'Must have TAKE? So close, detective!',
                    'Must have TAKE á? Gần đúng rồi, thám tử!',
                ),
            },
            {
                line: fox(
                    'Is that a sentence or a salad?',
                    'Đó là câu nói hay là món gỏi vậy?',
                ),
            },
        ],
        page: 2,
    };
};
export const questionOf = (culprit: Suspect, id: QuestionId): Ask =>
    id === 'door' ? door : id === 'clear' ? clear(culprit) : tell(culprit);

/* On the screen */

export type Goal =
    | 'door'
    | 'sneak'
    | 'duel'
    | 'hear'
    | 'dodge'
    | 'clear'
    | 'chase'
    | 'tell'
    | 'party'
    | 'box'
    | 'tin';
export const goals: Record<Goal, Text> = {
    door: { en: 'Open the back door', vi: 'Mở cửa sau nhà hát' },
    sneak: {
        en: 'Get to the stage. Stay out of the light!',
        vi: 'Lẻn tới sân khấu. Tránh ánh đèn!',
    },
    duel: { en: 'Beat the three cards', vi: 'Thắng ba lá bài của Cáo' },
    hear: {
        en: 'Pull down the part that the Fox changed',
        vi: 'Giật tấm biển mà Cáo đã đổi lời',
    },
    dodge: { en: 'Look out!', vi: 'Coi chừng trên đầu!' },
    clear: { en: 'Prove the Fox wrong', vi: 'Bác lời Cáo' },
    chase: { en: 'Catch the Fox!', vi: 'Đuổi theo Cáo!' },
    tell: { en: 'Tell them what happened', vi: 'Kể chuyện gì đã xảy ra' },
    party: { en: 'What is going on?', vi: 'Chuyện gì thế này?' },
    box: { en: 'Open your present', vi: 'Mở quà của bạn' },
    tin: {
        en: 'There is something else in the box',
        vi: 'Trong hộp còn gì đó',
    },
};

/** What each card wants, before it begins. */
export const rulesOf = (
    culprit: Suspect,
): Record<1 | 2 | 3, { title: Text; steps: readonly Text[] }> => {
    const name = NAMES[culprit];
    return {
        1: {
            title: { en: 'Card 1: the changed words', vi: 'Lá 1: Lời bị đổi' },
            steps: [
                {
                    en: `The Fox reads what ${name} told you, but he changes one part.`,
                    vi: `Cáo đọc lại lời khai của ${name}, nhưng đổi mất một chỗ.`,
                },
                {
                    en: 'Every part is on a board. Run to the changed one and pull its rope with E.',
                    vi: 'Mỗi mẩu câu nằm trên một tấm biển. Chạy tới tấm bị đổi, bấm E để giật dây.',
                },
                {
                    en: 'The wrong board costs a shield.',
                    vi: 'Giật nhầm thì mất một lá chắn.',
                },
            ],
        },
        2: {
            title: { en: 'Card 2: show the proof', vi: 'Lá 2: Đưa bằng chứng' },
            steps: [
                {
                    en: `You know who took the parcel: ${name}. Walk against the lamp and push its light onto them.`,
                    vi: `Bạn đã biết ai lấy gói hàng: ${name}. Đi sát vào cây đèn để đẩy ánh sáng tới đó.`,
                },
                {
                    en: 'Pick up two real proofs with E and throw them into the light.',
                    vi: 'Nhặt hai bằng chứng thật bằng E, rồi ném vào vùng sáng.',
                },
                {
                    en: 'The wrong person or a false proof costs a shield.',
                    vi: 'Nhầm người hoặc nhầm bằng chứng thì mất một lá chắn.',
                },
            ],
        },
        3: {
            title: { en: 'Card 3: prove him wrong', vi: 'Lá 3: Bác lời Cáo' },
            steps: [
                {
                    en: 'First get out of the way of everything that falls.',
                    vi: 'Đầu tiên, né mọi thứ rơi xuống.',
                },
                {
                    en: 'Then the Fox blames somebody else. Build the sentence that proves him wrong.',
                    vi: 'Sau đó Cáo đổ tội cho người khác. Ghép câu chứng minh Cáo nói sai.',
                },
            ],
        },
    };
};

/** Bu thinks aloud when nothing happens for a while. Only to be read. */
export const nudges = {
    sneak: bu(
        'I am safe behind things. Unless he says where he will look!',
        'Nấp sau đồ vật là an toàn. Trừ khi Cáo nói sẽ soi chỗ đó!',
    ),
    hear: bu(
        'What did they really say? It is in my notebook.',
        'Lời khai thật nằm trong sổ tay (N).',
    ),
    push: bu(
        'I can push that lamp along.',
        'Mình đẩy được cái đèn đó sang hai bên.',
    ),
    show: bu(
        'What proves it? A name and a time, or a picture.',
        'Thứ gì chứng minh được? Có tên và giờ, hoặc có hình.',
    ),
    chase: bu('Listen! Somebody saw him.', 'Nghe kìa! Có người thấy Cáo.'),
    box: bu('That box has my name on it!', 'Cái hộp kia ghi tên mình!'),
} satisfies Record<string, Line>;

/** The pages of the notebook. */
export const grammar: readonly { title: Text; note: Text }[] = [
    {
        title: { en: 'said that... had to', vi: 'kể lại việc phải làm' },
        note: {
            en: '"Everything has to be ready." → He said that everything had to be ready.',
            vi: 'Kể lại thì has to lùi thành had to.',
        },
    },
    {
        title: { en: 'What did they really say?', vi: 'nghe chỗ bị đổi' },
        note: {
            en: 'A number, something they did, or the reason why.',
            vi: 'Cáo chỉ đổi một chỗ. So với lời khai thật ở trang bên trái.',
        },
    },
    {
        title: { en: "must have, can't have + V3", vi: 'hẳn đã, không thể đã' },
        note: {
            en: "She was signing for her noodles at 8:12, so she can't have been at the door.",
            vi: "Can't have been nói về lúc đó. Can't be nói về bây giờ.",
        },
    },
];
