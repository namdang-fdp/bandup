/** What is said, asked and found in the mission. The questions are those of lesson 3. */
import { levels } from '../../../data/levels';
import type { Line, Task, Text } from '../../../data/types';
import type { Question as Asked } from '../../logic/sentence';
import type { Fork } from '../../engine/forks';
import type { Goal } from '../logic/mission';
import type { Post } from '../logic/shop';

const lesson = levels('nam')[2];
const task = <T extends Task['type']>(id: string, type: T) => {
    const found = lesson.tasks.find((each) => each.id === id);
    if (found?.type !== type) throw new Error(`Lesson 3 has no ${type} ${id}`);
    return found as Extract<Task, { type: T }>;
};
const line = (who: Line['who'], en: string, vi: string): Line => ({
    who,
    en,
    vi,
});
const nam = (en: string, vi: string) => line('nam', en, vi);

export type ItemId = 'clock' | 'bell' | 'map' | 'phone' | 'tape' | 'ribbon';

type Question = Asked<ItemId>;

function build(
    id: ItemId,
    n: number,
    item: Text,
    why: Text,
    meaning: string,
    order: readonly number[],
    extra: readonly string[],
    page: number,
    wrong: Line,
): Question {
    const { answer, reply } = task(`3-${n}`, 'tiles');
    const all = [...answer, ...extra];
    return {
        id,
        item,
        why,
        meaning,
        pieces: order.map((i) => all[i]),
        answer,
        reply: reply![0],
        wrong: [{ line: wrong }],
        page,
    };
}

function tag(
    id: ItemId,
    n: number,
    item: Text,
    why: Text,
    wrong: Record<string, Line>,
): Question {
    const { prompt, options, answer, reply } = task(`3-${n}`, 'choice');
    return {
        id,
        item,
        why,
        meaning: prompt.vi,
        start: prompt.en.replace(' ___?', ''),
        pieces: options,
        answer: [options[answer]],
        reply: reply![0],
        wrong: Object.entries(wrong).map(([piece, line]) => ({ piece, line })),
        page: 2,
    };
}

export const questions: readonly Question[] = [
    build(
        'clock',
        1,
        { en: 'the clock', vi: 'đồng hồ' },
        {
            en: 'The app says 8:05. Is that true? Ask Nam for the time.',
            vi: 'Ứng dụng ghi 8:05. Hỏi xem Nam tới lúc mấy giờ.',
        },
        'Anh tới lúc mấy giờ?',
        [2, 0, 3, 1],
        [],
        0,
        nam('Sorry? What about the time?', 'Hả? Giờ giấc làm sao cơ?'),
    ),
    build(
        'bell',
        2,
        { en: 'the bell', vi: 'cái chuông' },
        {
            en: 'Bu heard no bell. Ask Nam about it.',
            vi: 'Bu không nghe chuông. Hỏi xem Nam có bấm không.',
        },
        'Anh có bấm chuông không?',
        [3, 1, 2, 0],
        [],
        0,
        nam('Sorry? What about the bell?', 'Hả? Cái chuông làm sao cơ?'),
    ),
    build(
        'map',
        3,
        { en: 'the map of customers', vi: 'bản đồ khách hàng' },
        {
            en: 'Who was near the door after 8:05? Ask politely about his way.',
            vi: 'Sau 8:05 ai còn ở gần cửa? Hỏi lịch sự xem sau đó Nam đi đâu.',
        },
        'Anh cho mình biết sau đó anh đi đâu được không?',
        [2, 5, 0, 6, 1, 4, 3],
        ['did', 'go'],
        1,
        nam(
            'You want to know where I went?',
            'Bạn muốn biết mình đã đi đâu á?',
        ),
    ),
    tag(
        'phone',
        4,
        { en: 'the delivery photo', vi: 'ảnh giao hàng' },
        {
            en: 'The photo shows the parcel at the door. Make sure.',
            vi: 'Ảnh chụp gói hàng ở cửa. Hỏi lại cho chắc là Nam đã để ở đó.',
        },
        {
            "don't you": nam(
                "Don't I what? I leave parcels at a lot of doors.",
                'Mình không làm gì cơ? Ngày nào mình chẳng để hàng ở cửa nhà người ta.',
            ),
            'did you': nam(
                "I did! Why do you say I didn't?",
                'Mình có để mà! Sao lại nói là không?',
            ),
        },
    ),
    tag(
        'tape',
        5,
        { en: 'the roll of tape', vi: 'cuộn băng dính' },
        {
            en: 'Was the box still closed at 8:05? Make sure.',
            vi: 'Lúc 8:05 hộp còn dán kín chứ? Hỏi lại cho chắc.',
        },
        {
            "wasn't it": nam(
                "Wasn't it what? Who told you it was open?",
                'Không phải cái gì? Ai bảo bạn là nó bị mở?',
            ),
            'is it': nam(
                "Now? I don't know. I haven't got it!",
                'Bây giờ á? Mình không biết. Mình có giữ nó đâu!',
            ),
        },
    ),
    tag(
        'ribbon',
        6,
        { en: 'a ribbon in his bag', vi: 'dải ruy băng trong ba lô' },
        {
            en: 'There is a ribbon in the bag. Ask if there is more to tell.',
            vi: 'Trong ba lô có dải ruy băng. Hỏi xem còn chuyện gì chưa kể.',
        },
        {
            "haven't you": nam("Haven't I what?", 'Mình chưa làm gì cơ?'),
            'did you': nam(
                "Did I what? You're confusing me.",
                'Mình đã làm gì cơ? Bạn làm mình rối quá.',
            ),
        },
    ),
];

export const questionOf = (id: ItemId) =>
    questions.find((question) => question.id === id)!;

/** Bu wonders about the theatre in the first lesson already. */
function lightsOn(): Line {
    const found = levels('nam')[0].hook.find(({ en }) =>
        en.startsWith('Nobody has used that theatre'),
    );
    if (!found) throw new Error('Lesson 1 has no line about the theatre');
    return found;
}

export const said = {
    start: line(
        'bu',
        'Muddy footprints! Somebody walked this way.',
        'Dấu giày bùn! Có người đã đi lối này.',
    ),
    tyres: line(
        'bu',
        'Tyre marks. And a piece of paper!',
        'Vết bánh xe. Và một tờ giấy!',
    ),
    notHere: {
        flowers: line(
            'auntie',
            'Not here! Read it again.',
            'Không phải ở đây! Đọc lại đi.',
        ),
        green: line(
            'uncle',
            'Not here! Read it again.',
            'Không phải ở đây! Đọc lại đi.',
        ),
    },
    linked: line(
        'bu',
        'Nam brought my parcel. Maybe he saw something!',
        'Nam giao gói hàng của mình. Có khi anh ấy thấy gì đó!',
    ),
    gone: line(
        'bu',
        'Nam, my parcel is gone. You brought it at 8:05, right?',
        'Anh Nam, gói hàng của mình mất rồi. Anh giao lúc 8:05, đúng không?',
    ),
    hello: lesson.intro[0],
    ribbon: line('bu', 'Is that a ribbon?', 'Kia là dải ruy băng à?'),
    rule: line(
        'nam',
        "Don't touch anything, please!",
        'Làm ơn đừng đụng vào đồ nhé!',
    ),
    wait: line(
        'bu',
        "He won't let me look. I'll wait until he turns around.",
        'Anh ấy không cho xem. Đợi anh ấy quay lưng đã.',
    ),
    hey: line('nam', 'Hey! What are you doing?', 'Này! Bạn đang làm gì đấy?'),
    out: line(
        'nam',
        "That's enough. Out, please! I'm working.",
        'Đủ rồi. Mời bạn ra ngoài! Mình đang làm việc.',
    ),
    coming: line('nam', 'Coming!', 'Ra ngay đây!'),
    guard: line(
        'bu',
        "He won't leave that bag. How can I make him move?",
        'Anh ấy không rời cái ba lô. Làm sao để anh ấy đi chỗ khác nhỉ?',
    ),
    high: line(
        'bu',
        'Too high! I need something to stand on.',
        'Cao quá! Phải có gì để đứng lên.',
    ),
    /** Nam to himself, before he goes there. */
    goes: {
        shelf: line(
            'nam',
            'I need a box from the shelf.',
            'Mình cần một cái thùng trên kệ.',
        ),
        counter: line(
            'nam',
            "Where's my pen? On the counter, maybe.",
            'Bút của mình đâu? Chắc ở trên quầy.',
        ),
        door: line('nam', 'This one goes by the door.', 'Cái này để cạnh cửa.'),
    } satisfies Record<Post, Line>,
    noodles: line(
        'vendor',
        'Hot noodles! Come in from the rain.',
        'Mì nóng đây! Vào trú mưa đi.',
    ),
    away: line('nam', 'Stop following me!', 'Đừng đi theo mình nữa!'),
    caught: task('3-say', 'speak').reply![0],
    why: lesson.hook[0],
    lights: lightsOn(),
} as const;

/** Bu thinks aloud when nothing happens for a while. Only to be read. */
export const nudges = {
    dark: line(
        'bu',
        'It is dark. I need my torch.',
        'Tối quá. Phải bật đèn pin (F).',
    ),
    prints: line(
        'bu',
        'Where do the footprints go?',
        'Dấu giày đi về đâu nhỉ?',
    ),
    gate: line(
        'bu',
        'Which gate? The note says it.',
        'Cổng nào đây? Trong phiếu có ghi (N).',
    ),
    shop: line(
        'bu',
        'What else is in this shop?',
        'Trong tiệm còn món gì nữa nhỉ?',
    ),
    chase: line(
        'bu',
        'Listen! Somebody saw him.',
        'Nghe kìa! Có người thấy anh ấy.',
    ),
} as const;

export const slip = [
    { en: 'Delivered 8:05 p.m.', vi: 'Đã giao lúc 8:05 tối.' },
    { en: 'Driver: Nam', vi: 'Người giao: Nam' },
    {
        en: 'Shop: behind the blue gate, next to the noodle stall.',
        vi: 'Tiệm: sau cánh cổng xanh dương, cạnh quán mì.',
    },
] as const satisfies readonly Text[];

export type GateId = 'flowers' | 'shop' | 'green';
export const RIGHT_GATE: GateId = 'shop';

export type Branch =
    'lights' | 'stall' | 'blue' | 'red' | 'straight' | 'stairs' | 'gate';
/** Where Nam is out of sight, and what somebody who saw him calls. */
export const forks: readonly Fork<Branch>[] = [
    {
        call: line(
            'vendor',
            'He ran past the noodle stall, not under the lights!',
            'Nó chạy qua quán mì, không phải chỗ dây đèn!',
        ),
        right: 'stall',
        wrong: ['lights'],
    },
    {
        call: line(
            'auntie',
            'He turned left after the red scooter!',
            'Nó rẽ trái sau chiếc xe máy đỏ!',
        ),
        right: 'red',
        wrong: ['blue', 'straight'],
    },
    {
        call: line(
            'uncle',
            "He didn't go up the stairs. He went through the gate!",
            'Nó không lên cầu thang. Nó chạy qua cổng!',
        ),
        right: 'gate',
        wrong: ['stairs'],
    },
];

const [tags, polite] = lesson.warmup!.explain;
/** The pages of the notebook. The first is the only one lesson 3 does not explain. */
export const grammar: readonly { title: Text; note: Text }[] = [
    {
        title: { en: 'Questions about the past', vi: 'Hỏi về quá khứ' },
        note: {
            en: 'What time did it start? Did you see it?',
            vi: 'did đứng trước chủ ngữ, động từ giữ nguyên: did + you + see.',
        },
    },
    { title: { en: 'Polite questions', vi: 'Hỏi lịch sự' }, note: polite },
    { title: { en: 'Question tags', vi: 'Câu hỏi đuôi' }, note: tags },
];

export const NAM_SAYS = { en: 'Nam says', vi: 'Nam kể' } as const;

/**
 * The evening as far as you know it. What `from` a question comes is only what Nam says; the rest
 * Bu saw.
 */
export const timeline: readonly {
    time: Text;
    text: Text;
    from?: ItemId;
    /** What nobody knows yet. */
    open?: true;
}[] = [
    {
        from: 'clock',
        time: { en: '8:05', vi: '8:05' },
        text: { en: "Nam came to Bu's house.", vi: 'Nam tới nhà Bu.' },
    },
    {
        from: 'bell',
        time: { en: '8:05', vi: '8:05' },
        text: {
            en: 'He rang the bell. Nobody answered.',
            vi: 'Nam bấm chuông, không ai ra.',
        },
    },
    {
        from: 'phone',
        time: { en: '8:05', vi: '8:05' },
        text: {
            en: 'He left the parcel at the door.',
            vi: 'Nam để gói hàng ở cửa.',
        },
    },
    {
        from: 'tape',
        time: { en: '8:05', vi: '8:05' },
        text: { en: 'The box was still closed.', vi: 'Hộp còn dán kín.' },
    },
    {
        from: 'map',
        time: { en: 'Then', vi: 'Sau đó' },
        text: {
            en: 'He went to a customer across town.',
            vi: 'Nam đi giao cho khách ở bên kia thành phố.',
        },
    },
    {
        open: true,
        time: { en: '8:05 to 8:20', vi: '8:05 đến 8:20' },
        text: { en: 'Who took the parcel?', vi: 'Ai đã lấy gói hàng?' },
    },
    {
        time: { en: '8:20', vi: '8:20' },
        text: {
            en: 'Bu opened the door. The step was empty.',
            vi: 'Bu mở cửa, bậc thềm trống.',
        },
    },
];

/** What you are doing right now, after so many answers. */
export const goals = (n: number): Record<Goal, Text> => ({
    prints: { en: 'Follow the muddy footprints', vi: 'Đi theo dấu giày bùn' },
    shop: {
        en: 'Find the shop of Nam, who brought the present',
        vi: 'Tìm tiệm của Nam, người giao gói quà',
    },
    ask: {
        en: `Search while Nam's back is turned · ${n}/5`,
        vi: `Lục đồ lúc Nam quay lưng · ${n}/5`,
    },
    cover: {
        en: 'Ask a question now, or he will know!',
        vi: 'Hỏi ngay một câu để khỏi lộ!',
    },
    bag: {
        en: "Find a way into Nam's bag",
        vi: 'Tìm cách lục ba lô của Nam',
    },
    chase: {
        en: 'Nam is running. After him!',
        vi: 'Nam bỏ chạy. Đuổi theo!',
    },
});
