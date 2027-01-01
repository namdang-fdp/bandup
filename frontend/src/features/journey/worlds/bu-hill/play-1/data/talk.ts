/** Every word of chapter 1. The English is that of the script: `docs/journey/b1/1-con-doc-cua-bu.md`. */
import type { Line, Text } from '../../../../data/types';
import { ask, type Ask } from '../../place/ask';
import type { FolkId } from '../../place/folk';
import type { ThingId } from '../../place/models';

const line =
    (who: Line['who']) =>
    (en: string, vi: string): Line => ({ who, en, vi });
const bu = line('bu');
const sau = line('sau');
const minh = line('minh');
const linh = line('linh');
const binh = line('binh');

export const said = {
    start: bu(
        "This is my house, but these aren't my things.",
        'Nhà mình đây, mà đồ này đâu phải của mình.',
    ),
    guitar: bu(
        'Somebody is playing the guitar. Badly.',
        'Có người đang chơi đàn. Dở tệ.',
    ),
    who: bu(
        'So who does these things every day?',
        'Vậy ai làm những việc này mỗi ngày nhỉ?',
    ),
    rain: bu("It's raining at the bottom of the hill!", 'Chân dốc mưa rồi!'),
    cover: binh('Rain! Cover the boxes!', 'Mưa! Che thùng đồ lại!'),
    neighbour: sau(
        "You're a good neighbour. I'm holding the cover for you!",
        'Cháu đúng là hàng xóm tốt. Bà đang giữ tấm bạt giúp cháu đây!',
    ),
    home: bu(
        'Five things are back home. And my chair, too!',
        'Năm món về nhà rồi. Cả ghế của mình nữa!',
    ),
    fish: linh(
        "Bu! My fish! They're at your house, and the cat is looking at them!",
        'Bu ơi! Cá của mình! Chúng ở nhà cậu, mà con mèo đang nhìn kìa!',
    ),
};

/** What they say about a thing that is not theirs. */
export const notMine: Record<'sau' | 'minh' | 'linh', Line> = {
    sau: sau(
        "That isn't mine. I don't use it.",
        'Cái đó không phải của bà. Bà không dùng.',
    ),
    minh: minh('Not mine, sorry.', 'Không phải của mình, xin lỗi nhé.'),
    linh: linh(
        "That isn't my thing. Try another house.",
        'Cái đó không phải của mình. Thử nhà khác đi.',
    ),
};

export const names: Record<FolkId, Text> = {
    sau: { en: 'Mrs. Sau', vi: 'bà Sáu' },
    minh: { en: 'Minh', vi: 'Minh' },
    linh: { en: 'Linh', vi: 'Linh' },
    binh: { en: 'Mr. Binh', vi: 'bác Bình' },
};

export type Owner = 'sau' | 'minh' | 'linh' | 'bu';
type Item = {
    id: ThingId;
    name: Text;
    owner: Owner;
    /** How you know whose it is. Its meaning is hidden until you have brought it to the right one. */
    habit?: Line;
    /** Why that makes it theirs. */
    because: Text;
    /** Where it goes. Hidden until it lies there. */
    place: Line;
    /** Why that spot is right, and what is wrong with each of the other two. */
    there: Text;
    not: readonly [Text, Text];
};
export const items: readonly Item[] = [
    {
        id: 'guitar',
        name: { en: 'the guitar', vi: 'cây đàn' },
        owner: 'minh',
        habit: minh(
            'I play the guitar at weddings.',
            'Mình chơi ghi-ta ở đám cưới.',
        ),
        because: {
            en: '“I play” is something he does again and again.',
            vi: 'Minh chơi ghi-ta ở đám cưới. “I play” là việc làm đều đều, nên đàn là của Minh. Giờ nghe Minh dặn treo ở đâu.',
        },
        place: minh(
            'Hang the guitar on the wall above my bed, please.',
            'Treo đàn lên tường, phía trên giường giúp mình.',
        ),
        there: {
            en: '“above my bed” is higher than the bed.',
            vi: '“above my bed” là phía trên giường, không chạm giường. Đàn treo đúng chỗ!',
        },
        not: [
            {
                en: 'This wall is next to the door. He said “above my bed”.',
                vi: 'Tường này ở cạnh cửa. Minh nói “above my bed”: tìm cái giường rồi nhìn lên.',
            },
            {
                en: 'That is “on the bed”. He said “on the wall above my bed”.',
                vi: 'Để thế này là “on the bed”, nằm trên giường. Minh nói “on the wall above my bed”.',
            },
        ],
    },
    {
        id: 'pot',
        name: { en: 'the pot', vi: 'cái nồi' },
        owner: 'sau',
        habit: sau(
            'I cook sticky rice for the whole street every morning.',
            'Sáng nào bà cũng nấu xôi cho cả xóm.',
        ),
        because: {
            en: '“every morning” tells you that she cooks with it all the time.',
            vi: 'Sáng nào bà cũng nấu xôi cho cả xóm. “every morning” là thói quen, nên nồi là của bà. Giờ nghe bà dặn đặt ở đâu.',
        },
        place: sau(
            'Put the pot on the shelf under the window.',
            'Đặt nồi lên cái kệ dưới cửa sổ.',
        ),
        there: {
            en: 'The shelf is under the window, the pot is on the shelf.',
            vi: 'Kệ ở “under the window”, nồi ở “on the shelf”. Đúng cả hai!',
        },
        not: [
            {
                en: 'This shelf is next to the door, not under the window.',
                vi: 'Kệ này ở cạnh cửa. Bà nói cái kệ “under the window”, ngay dưới cửa sổ.',
            },
            {
                en: 'On the floor it is under the shelf. She said “on the shelf”.',
                vi: 'Để dưới sàn là “under the shelf”. Bà nói “on the shelf”, tức là trên mặt kệ.',
            },
        ],
    },
    {
        id: 'helmet',
        name: { en: 'the bike helmet', vi: 'mũ xe đạp' },
        owner: 'linh',
        habit: linh('I ride my bike to school.', 'Mình đi xe đạp tới trường.'),
        because: {
            en: '“I ride my bike” is a habit, so she needs a helmet.',
            vi: 'Linh đi xe đạp tới trường. “I ride” là việc ngày nào cũng làm, nên mũ là của Linh. Giờ nghe Linh dặn treo ở đâu.',
        },
        place: linh(
            'Hang the helmet behind the door, please.',
            'Treo mũ sau cánh cửa giúp mình.',
        ),
        there: {
            en: '“behind the door” is the side you do not see from outside.',
            vi: '“behind the door” là sau cánh cửa, chỗ đứng ngoài không thấy. Đúng cái móc đó!',
        },
        not: [
            {
                en: 'This hook is next to the window.',
                vi: 'Móc này ở cạnh cửa sổ (window). Linh nói “behind the door”: nhìn ra phía sau cánh cửa.',
            },
            {
                en: 'That is “on the table”.',
                vi: 'Để thế này là “on the table”. Linh bảo treo (hang) “behind the door” mà.',
            },
        ],
    },
    {
        id: 'clock',
        name: { en: 'the alarm clock', vi: 'đồng hồ báo thức' },
        owner: 'minh',
        habit: minh(
            'I work at night, so I usually sleep until noon.',
            'Mình làm đêm nên thường ngủ tới trưa.',
        ),
        because: {
            en: 'The clock is set for noon, and he usually sleeps until noon.',
            vi: 'Minh thường ngủ tới trưa, mà đồng hồ hẹn đúng mười hai giờ trưa. Vậy nó là của Minh. Giờ nghe Minh dặn để ở đâu.',
        },
        place: minh(
            'Put the clock far from my bed. Then I have to get up!',
            'Để đồng hồ xa giường mình ra. Thế thì mình mới phải dậy!',
        ),
        there: {
            en: '“far from my bed” is the other end of the room.',
            vi: '“far from my bed” là xa giường. Nóc tủ ở tận góc bên kia, Minh phải dậy mới tắt được!',
        },
        not: [
            {
                en: 'That is right in his bed.',
                vi: 'Trên gối thì gần quá, với tay là tắt. Minh nói “far from my bed”, xa giường cơ.',
            },
            {
                en: 'This table is next to the bed.',
                vi: 'Cái bàn này sát giường, là “near”. Minh nói “far from”, ngược lại.',
            },
        ],
    },
    {
        id: 'chair',
        name: { en: 'the chair', vi: 'cái ghế' },
        owner: 'bu',
        because: { en: '', vi: '' },
        place: bu(
            'I always sit in front of the window.',
            'Mình luôn ngồi trước cửa sổ.',
        ),
        there: {
            en: '“in front of the window”, where Bu always sits.',
            vi: '“in front of the window” là trước cửa sổ. Chỗ Bu ngồi mỗi ngày đây rồi!',
        },
        not: [
            {
                en: 'This is in front of the door.',
                vi: 'Đây là “in front of the door”, chắn cả lối ra. Bu luôn ngồi trước “window”, cửa sổ.',
            },
            {
                en: 'This is next to the bed.',
                vi: 'Đây là cạnh giường. Bu luôn ngồi “in front of the window”.',
            },
        ],
    },
    {
        id: 'lamp',
        name: { en: 'the desk lamp', vi: 'đèn học' },
        owner: 'linh',
        habit: linh(
            'I study until midnight every night.',
            'Tối nào mình cũng học tới nửa đêm.',
        ),
        because: {
            en: '“every night” is a habit, and for that she needs a lamp.',
            vi: 'Tối nào Linh cũng học tới nửa đêm, nên cần đèn. “every night” là thói quen. Giờ nghe Linh dặn đặt ở đâu.',
        },
        place: linh(
            'The lamp goes between the books and the window.',
            'Đèn thì để giữa chồng sách và cửa sổ.',
        ),
        there: {
            en: '“between” has one thing on each side: books here, the window there.',
            vi: '“between A and B” là nằm giữa: một bên chồng sách, một bên cửa sổ. Chuẩn!',
        },
        not: [
            {
                en: 'This is between the books and the door.',
                vi: 'Chỗ này nằm giữa chồng sách và cửa ra vào (door). Linh nói “the window”, cửa sổ.',
            },
            {
                en: 'That is “on the books”.',
                vi: 'Để thế này là “on the books”, trên chồng sách. Linh nói “between”, ở giữa.',
            },
        ],
    },
];
export const itemOf = (id: ThingId) => items.find((each) => each.id === id)!;
export const habitsOf = (who: FolkId) =>
    items.flatMap(({ owner, habit }) =>
        owner === who && habit ? [habit] : [],
    );

/** What is strange in Bu's house. */
export const looks = [
    {
        id: 'lamp',
        text: {
            en: "A desk lamp. Bu doesn't have one. So whose is it?",
            vi: 'Một cái đèn học. Bu làm gì có đèn này. Vậy nó của ai?',
        },
    },
    {
        id: 'tank',
        text: {
            en: "Three fish in a tank. Bu doesn't have any fish.",
            vi: 'Ba con cá trong bể. Bu có nuôi cá bao giờ đâu.',
        },
    },
    {
        id: 'gap',
        text: {
            en: "Bu's chair always stands here. Today it is gone.",
            vi: 'Ghế của Bu luôn ở chỗ này. Hôm nay nó biến mất. Ai đang ngồi trên nó?',
        },
    },
] as const satisfies readonly { id: string; text: Text }[];
export type LookId = (typeof looks)[number]['id'];

const why = {
    now: {
        en: 'this asks about right now. Ask about habits to find the owner.',
        vi: 'nó hỏi lúc này, mà lúc này thì ai cũng thấy rồi. Muốn tìm chủ phải hỏi thói quen.',
    },
};

/** Who is asked about which thing. Hers comes first, and has no limit. */
export const asked: Record<
    'guitar' | 'pot' | 'helmet' | 'clock' | 'chair',
    FolkId
> = {
    guitar: 'sau',
    pot: 'minh',
    helmet: 'minh',
    clock: 'linh',
    chair: 'binh',
};
export type AskId = keyof typeof asked;
export const asks: readonly Ask<AskId>[] = [
    ask<AskId>({
        id: 'guitar',
        item: { en: 'The guitar', vi: 'Cây đàn' },
        why: {
            en: 'She is playing it now. Ask if she often does that.',
            vi: 'Bà đang gảy đàn. Hỏi xem bà có hay chơi đàn không.',
        },
        meaning: 'Bà có chơi ghi-ta không?',
        pieces: ['playing', 'do', 'the guitar', 'you', 'play', 'are'],
        answer: ['do', 'you', 'play', 'the guitar'],
        reply: sau(
            "No, never. I'm only playing it because it's here.",
            'Không bao giờ. Nó ở đây thì bà gảy thôi.',
        ),
        because: {
            en: '“Do you play…?” asks about habits. She never plays, so it is not hers.',
            vi: '“Do you play…?” hỏi thói quen. Bà không bao giờ chơi, chỉ gảy vì đàn nằm đó. Vậy đàn không phải của bà. Bấm E để bê đàn đi tìm chủ.',
        },
        near: [
            {
                says: 'Are you playing the guitar?',
                line: sau(
                    "Yes, I am! Can't you hear me?",
                    'Có chứ! Cháu không nghe thấy à?',
                ),
                because: why.now,
            },
        ],
        otherwise: {
            line: sau('The guitar? What about it?', 'Cây đàn à? Nó làm sao?'),
            because: {
                en: 'she cannot tell what you ask. Start with one helper: “do” for habits.',
                vi: 'bà chưa hiểu bạn hỏi gì. Câu hỏi thói quen đi theo thứ tự: do + người + việc + cái gì.',
            },
        },
        page: 0,
    }),
    ask<AskId>({
        id: 'pot',
        item: { en: 'The pot', vi: 'Cái nồi' },
        why: {
            en: 'Minh is stirring the pot. Ask if he often cooks.',
            vi: 'Minh đang khuấy nồi. Hỏi xem Minh có hay nấu ăn không.',
        },
        meaning: 'Anh có hay nấu ăn không?',
        pieces: ['cook', 'are', 'often', 'do', 'cooking', 'you'],
        answer: ['do', 'you', 'often', 'cook'],
        also: [
            ['do', 'you', 'cook', 'often'],
            ['do', 'you', 'cook'],
        ],
        reply: minh(
            "Never! I'm cooking because this pot is in my kitchen.",
            'Chẳng bao giờ! Cái nồi nằm trong bếp nên mình nấu thôi.',
        ),
        because: {
            en: '“Do you … cook?” asks about habits. He never cooks, so the pot is not his.',
            vi: '“Do you … cook?” hỏi thói quen. Minh chẳng bao giờ nấu, nên nồi không phải của Minh. Ai nấu ăn mỗi ngày nhỉ?',
        },
        near: [
            {
                says: 'Are you cooking?',
                line: minh(
                    "Yes, I'm making soup. I think it's soup.",
                    'Ừ, mình đang nấu súp. Chắc là súp.',
                ),
                because: why.now,
            },
            {
                says: 'Are you often cooking?',
                line: minh(
                    'Sorry, the pot is too loud! Say that again?',
                    'Xin lỗi, nồi sôi to quá! Nói lại đi?',
                ),
                because: {
                    en: '“often” goes with a habit: “do” and the plain verb.',
                    vi: '“often” nói về thói quen, nên đi với “do” và động từ gốc, không đi với “are … cooking”.',
                },
            },
        ],
        otherwise: {
            line: minh(
                'Sorry, the pot is too loud! Say that again?',
                'Xin lỗi, nồi sôi to quá! Nói lại đi?',
            ),
            because: {
                en: 'the order is: do + you + often + verb.',
                vi: 'thứ tự chưa khớp. Hỏi thói quen: do + người + often + động từ gốc.',
            },
        },
        page: 0,
    }),
    ask<AskId>({
        id: 'helmet',
        item: { en: 'The helmet', vi: 'Mũ xe đạp' },
        why: {
            en: 'The helmet on his head is tiny. Ask whose helmet he has on.',
            vi: 'Minh đội cái mũ bé xíu. Hỏi xem anh đang đội mũ của ai.',
        },
        meaning: 'Anh đang đội mũ của ai thế?',
        pieces: ['wearing', 'helmet', 'do', 'whose', 'you', 'are', 'wear'],
        answer: ['whose', 'helmet', 'are', 'you', 'wearing'],
        reply: minh(
            "I don't know. I don't have a bike.",
            'Mình không biết. Mình có xe đạp đâu.',
        ),
        because: {
            en: 'The helmet is on his head now, so “are you wearing”. He has no bike: it is not his.',
            vi: 'Mũ đang ở trên đầu lúc này, nên hỏi “are you wearing”. Minh không có xe đạp, vậy chủ mũ là người đi xe đạp.',
        },
        near: [
            {
                says: 'Whose helmet do you wear?',
                line: minh(
                    "Every day? I don't wear one. Look at me now!",
                    'Ngày thường á? Mình có đội đâu. Nhìn mình lúc này này!',
                ),
                because: {
                    en: 'this asks about every day. The helmet is on his head now.',
                    vi: 'nó hỏi chuyện ngày thường. Cái mũ đang ở trên đầu Minh ngay lúc này mà.',
                },
            },
        ],
        otherwise: {
            line: minh(
                'My head? It hurts. Boxes are falling on it.',
                'Đầu mình á? Đau. Thùng đồ cứ rơi trúng.',
            ),
            because: {
                en: '“whose” and the thing come first: whose helmet …',
                vi: '“whose” đi liền với món đồ và đứng đầu câu: whose helmet … Rồi mới tới are + người + việc đang làm.',
            },
        },
        page: 0,
    }),
    ask<AskId>({
        id: 'clock',
        item: { en: 'The alarm clock', vi: 'Đồng hồ báo thức' },
        why: {
            en: 'The clock is making a terrible noise. Ask why.',
            vi: 'Đồng hồ đang kêu inh ỏi. Hỏi vì sao.',
        },
        meaning: 'Sao nó đang kêu vậy?',
        pieces: ['ringing', 'does', 'why', 'it', 'is', 'ring'],
        answer: ['why', 'is', 'it', 'ringing'],
        reply: linh(
            'Somebody wants to get up at noon. Not me! I get up at six.',
            'Có người muốn dậy lúc mười hai giờ trưa. Không phải mình! Mình dậy lúc sáu giờ.',
        ),
        because: {
            en: 'It is ringing now, so “is it ringing”. Linh gets up at six: the clock is not hers.',
            vi: 'Nó đang kêu lúc này, nên hỏi “is it ringing”. Linh dậy lúc sáu giờ, còn chủ đồng hồ ngủ tới trưa. Ai ngủ tới trưa nhỉ?',
        },
        near: [
            {
                says: 'Why does it ring?',
                line: linh(
                    "Because it's a clock! But why now?",
                    'Vì nó là đồng hồ! Nhưng sao lại là lúc này?',
                ),
                because: {
                    en: 'this asks what a clock always does. You want to know why it rings now.',
                    vi: 'nó hỏi chuyện đồng hồ vốn hay kêu. Cái cần biết là sao nó kêu ngay lúc này.',
                },
            },
        ],
        otherwise: {
            line: linh(
                "What? I can't hear you! It's ringing!",
                'Gì cơ? Mình không nghe được! Nó đang kêu!',
            ),
            because: {
                en: 'the order is: why + is + it + …ing.',
                vi: 'thứ tự chưa khớp. Hỏi việc đang xảy ra: why + is + nó + động từ đuôi -ing.',
            },
        },
        page: 0,
    }),
    ask<AskId>({
        id: 'chair',
        item: { en: 'The chair', vi: 'Cái ghế' },
        why: {
            en: "He is sitting on Bu's chair. Ask if he often sits here.",
            vi: 'Bác ngồi trên ghế của Bu. Hỏi xem bác có hay ngồi đây không.',
        },
        meaning: 'Bác có hay ngồi đây không?',
        pieces: ['sit', 'here', 'are', 'usually', 'do', 'sitting', 'you'],
        answer: ['do', 'you', 'usually', 'sit', 'here'],
        also: [
            ['do', 'you', 'sit', 'here', 'usually'],
            ['do', 'you', 'sit', 'here'],
        ],
        reply: binh(
            'No, I usually sit in my truck. Is this your chair?',
            'Không, bác hay ngồi trong xe. Ghế của cháu à?',
        ),
        because: {
            en: '“Do you usually sit…?” asks about habits. He sits in his truck, so the chair is free: it is Bu’s!',
            vi: '“Do you usually sit…?” hỏi thói quen. Bác hay ngồi trong xe, chỉ ngồi tạm ở đây. Ghế này là của Bu, mang về số 5 thôi!',
        },
        near: [
            {
                says: 'Are you sitting here?',
                line: binh(
                    "Yes, I am. Can't you see me?",
                    'Ừ, bác đang ngồi. Cháu không thấy à?',
                ),
                because: why.now,
            },
        ],
        otherwise: {
            line: binh(
                'My legs are old, not my ears. Say it again.',
                'Chân bác già chứ tai bác chưa già. Nói lại đi.',
            ),
            because: {
                en: 'the order is: do + you + usually + verb + here.',
                vi: 'thứ tự chưa khớp. Hỏi thói quen: do + người + usually + động từ gốc + ở đâu.',
            },
        },
        page: 0,
    }),
];

export const tip: Text = {
    en: 'Who uses a thing now is not always its owner. Ask, carry it, and listen to what people do every day.',
    vi: 'Người đang dùng một món chưa chắc là chủ của nó. Hỏi, bê món đó đi, rồi nghe xem ai làm việc ấy mỗi ngày.',
};
export const grammar = [
    {
        title: { en: 'Now or always?', vi: 'Lúc này hay luôn luôn?' },
        note: {
            en: "Right now: am / is / are + …ing. I'm playing it. Every day: the plain verb. I play it at weddings. Ask with “are you playing…?” for now and “do you play…?” for habits.",
            vi: "Việc đang làm lúc này: am / is / are + động từ -ing. I'm playing it. Việc làm đều đều: động từ gốc. I play it at weddings. Hỏi lúc này: Are you playing…? Hỏi thói quen: Do you play…?",
        },
    },
    {
        title: { en: 'How often?', vi: 'Bao lâu một lần?' },
        note: {
            en: 'always, usually, often, never: before the verb. I usually sleep until noon. every day, every night: at the end.',
            vi: 'always (luôn luôn), usually (thường), often (hay), never (không bao giờ) đứng trước động từ: I usually sleep until noon. every day, every night đứng cuối câu.',
        },
    },
    {
        title: { en: 'Where is it?', vi: 'Nó ở đâu?' },
        note: {
            en: 'on, under, above, behind, in front of, between A and B, far from.',
            vi: 'on: trên mặt. under: ở dưới. above: phía trên, không chạm. behind: phía sau. in front of: phía trước. between A and B: ở giữa A và B. far from: xa.',
        },
    },
] as const;
