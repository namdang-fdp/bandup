/** Every word of chapter 2. The English is that of the script: `docs/journey/b1/1-con-doc-cua-bu.md`. */
import type { Line, Text } from '../../../../data/types';
import { ask, type Ask } from '../../place/ask';
import type { FolkId } from '../../place/folk';

const line =
    (who: Line['who']) =>
    (en: string, vi: string): Line => ({ who, en, vi });
const bu = line('bu');
const sau = line('sau');
const minh = line('minh');
const linh = line('linh');
const binh = line('binh');
const kiki = line('kiki');

export const said = {
    truck: binh(
        "My truck can't climb stairs. Sorry!",
        'Xe bác không leo bậc thang được. Xin lỗi nhé!',
    ),
    line: bu(
        "Then we're the truck. Everybody, stand in a line!",
        'Vậy tụi mình làm xe tải. Mọi người xếp hàng nào!',
    ),
    free: linh(
        'Mrs. Sau is cleaning the steps. Minh is free!',
        'Bà Sáu đang lau bậc thang. Anh Minh rảnh!',
    ),
    got: minh("I've got it. Who's next?", 'Mình cầm rồi. Tới ai đây?'),
    ready: linh(
        "I'm ready! Be careful with my mirror.",
        'Mình sẵn sàng rồi! Cẩn thận cái gương nhé.',
    ),
    eggs: linh(
        "Now the eggs. I'm making a cake for everybody.",
        'Giờ tới trứng. Mình đang làm bánh cho cả xóm.',
    ),
    wet: linh(
        'Not him! His hands are wet. She can take them.',
        'Đừng đưa anh ấy! Tay anh ấy ướt. Bà ấy cầm được.',
    ),
    ten: sau("I've got them. All ten!", 'Bà cầm rồi. Đủ mười quả!'),
    cat: bu(
        'The cat is going to your fish! It wants them for lunch!',
        'Con mèo đang tới chỗ cá của cậu! Nó muốn ăn trưa bằng cá!',
    ),
    ball: minh(
        'I have a ball. What do I do with it?',
        'Mình có quả bóng. Mình làm gì với nó đây?',
    ),
    likes: minh(
        'Look, it likes the ball more than the fish!',
        'Nhìn kìa, nó thích bóng hơn cá!',
    ),
    label: binh(
        "I can't read this label. My glasses are wet.",
        'Bác không đọc được cái nhãn. Kính bác ướt rồi.',
    ),
    seven: sau(
        'Give me a minute. It says: Linh, number seven.',
        'Chờ bà một chút. Nó ghi: Linh, số bảy.',
    ),
    heavy: sau(
        "This tank is heavy. I can't hold it for long!",
        'Bể này nặng. Bà không giữ lâu được đâu!',
    ),
    coming: linh(
        "I'm coming down. We can carry it together.",
        'Mình xuống đây. Hai đứa mình cùng khiêng.',
    ),
    slowly: linh(
        "Slowly! They don't like big waves.",
        'Từ từ thôi! Chúng không thích sóng to.',
    ),
    whose: linh(
        'Are they all right? Whose fish are they, Bu?',
        'Chúng có sao không? Cá của ai đây, Bu?',
    ),
    feed: linh(
        "That's right. I feed them every morning, before school.",
        'Đúng rồi. Sáng nào mình cũng cho chúng ăn, trước khi đi học.',
    ),
    five: sau(
        'The label says number seven. Why was the tank at number five?',
        'Nhãn ghi số bảy. Sao cái bể lại ở số năm?',
    ),
    reads: binh(
        "I don't read the labels. Kiki reads them to me.",
        'Bác có đọc nhãn đâu. Kiki đọc cho bác.',
    ),
    numbers: kiki(
        'Five, one, three, seven! Five, one, three, seven!',
        'Năm, một, ba, bảy! Năm, một, ba, bảy!',
    ),
    same: bu(
        'Kiki says the same thing every time!',
        'Lần nào Kiki cũng nói y như nhau!',
    ),
};
/** When the two things are there, and nobody knows which one goes where. */
const WHO = 'Pass who what?';
const puzzled = (who: 'minh' | 'binh' | 'sau') =>
    line(who)(WHO, 'Chuyền gì cho ai cơ?');
export const isNoMistake = ({ en }: Line) => en === WHO;
const sorry = (who: 'minh' | 'binh' | 'sau') =>
    line(who)('Sorry? Who gets it?', 'Gì cơ? Đưa ai?');

export const names: Record<FolkId, Text> = {
    sau: { en: 'Mrs. Sau', vi: 'bà Sáu' },
    minh: { en: 'Minh', vi: 'Minh' },
    linh: { en: 'Linh', vi: 'Linh' },
    binh: { en: 'Mr. Binh', vi: 'bác Bình' },
};

const ORDER: Text = {
    en: 'they cannot tell who gets what. A person first: give Minh the mirror. Or the thing first, then “to”.',
    vi: 'người nghe chưa biết đưa gì cho ai. Nói người trước thì không cần “to”; nói đồ trước thì thêm “to” rồi mới tới người.',
};
const RARE: Text = {
    en: 'some people in England say this, but it is rare. With “it” or “them”, say the thing first, then “to”. This does not count as a mistake.',
    vi: 'có người Anh nói vậy, nhưng hiếm. Đồ là “it” hay “them” thì nói đồ trước, rồi “to” và người. Câu này không tính là sai.',
};

export type TurnId =
    'mirror-1' | 'mirror-2' | 'eggs' | 'ball' | 'label' | 'tank';
/** In the order of the game. `whom` is the one you tell. */
export type Turn = Ask<TurnId> & { whom: 'binh' | 'minh' | 'sau' };
const turn = (
    whom: Turn['whom'],
    own: Parameters<typeof ask<TurnId>>[0],
): Turn => ({ ...ask<TurnId>(own), whom });
export const turns: readonly Turn[] = [
    turn('binh', {
        id: 'mirror-1',
        item: { en: "Linh's mirror", vi: 'Cái gương của Linh' },
        why: {
            en: 'It has to go up. Linh said who is free: tell Mr. Binh.',
            vi: 'Gương phải đi lên. Linh vừa gọi xem ai rảnh: bảo bác Bình đưa cho người đó.',
        },
        meaning: 'Đưa gương cho Minh đi bác.',
        end: '.',
        pieces: ['the mirror', 'to', 'give', 'Minh'],
        answer: ['give', 'Minh', 'the mirror'],
        also: [['give', 'the mirror', 'to', 'Minh']],
        reply: said.got,
        because: {
            en: 'Who gets it, then what. No “to” is needed when the person comes first.',
            vi: 'Bà Sáu đang bận lau bậc, Minh thì rảnh. Nói người trước: “give Minh the mirror”. Nói đồ trước thì thêm “to”: “give the mirror to Minh”.',
        },
        near: [
            {
                says: 'Give Minh to the mirror.',
                line: minh('Hello, handsome.', 'Chào anh đẹp trai.'),
                because: {
                    en: 'now the mirror gets Minh. After “to” comes the one who gets something.',
                    vi: 'câu này là đưa Minh cho cái gương! Sau “to” phải là người nhận.',
                },
            },
        ],
        otherwise: {
            line: binh('Give what? To who?', 'Đưa gì? Cho ai?'),
            because: ORDER,
        },
        page: 0,
    }),
    turn('minh', {
        id: 'mirror-2',
        item: { en: 'The mirror', vi: 'Cái gương' },
        why: {
            en: 'Linh is ready at the top. Tell Minh to pass it on.',
            vi: 'Linh đợi sẵn ở trên. Bảo Minh chuyền gương lên cho Linh.',
        },
        meaning: 'Chuyền nó cho cô ấy.',
        end: '.',
        pieces: ['him', 'it', 'to', 'pass', 'her'],
        answer: ['pass', 'it', 'to', 'her'],
        reply: said.eggs,
        because: {
            en: '“it” is the mirror, “her” is Linh. With “it”, the thing comes first.',
            vi: '“it” là cái gương, “her” là Linh. Đồ là “it” thì nói “it” trước, rồi “to her”.',
        },
        near: [
            {
                says: 'Pass it to him.',
                line: minh(
                    "To him? Which him? It's only me here!",
                    'Cho anh ấy? Anh nào? Ở đây có mỗi mình!',
                ),
                because: {
                    en: '“him” is a man. Linh is a girl: “her”.',
                    vi: '“him” là anh ấy. Linh là con gái, nên nói “her”.',
                },
            },
            { says: 'Pass her it.', line: puzzled('minh'), because: RARE },
        ],
        otherwise: { line: sorry('minh'), because: ORDER },
        page: 1,
    }),
    turn('binh', {
        id: 'eggs',
        item: { en: 'The ten eggs', vi: 'Mười quả trứng' },
        why: {
            en: 'Who can take the eggs? Listen to Linh, look who she means.',
            vi: 'Trứng đưa cho ai? Linh vừa nói “him” và “she”: nhìn xem là ai rồi bảo bác Bình.',
        },
        meaning: 'Chuyền chúng cho bà ấy.',
        end: '.',
        pieces: ['to', 'him', 'them', 'pass', 'it', 'her'],
        answer: ['pass', 'them', 'to', 'her'],
        reply: said.ten,
        because: {
            en: 'Ten eggs are “them”. Her hands are dry, his are wet.',
            vi: 'Mười quả trứng là nhiều nên dùng “them”. Tay Minh ướt, còn bà Sáu cầm được, nên là “to her”.',
        },
        near: [
            {
                says: 'Pass them to him.',
                line: minh(
                    'My hands are wet! Sorry!',
                    'Tay mình ướt! Xin lỗi!',
                ),
                because: {
                    en: '“him” is Minh, and his hands are wet. Linh said “she can take them”.',
                    vi: '“him” là Minh, mà tay Minh đang ướt. Linh bảo “She can take them”: bà Sáu.',
                },
            },
            {
                says: 'Pass it to her.',
                line: binh('Just one egg?', 'Một quả thôi à?'),
                because: {
                    en: '“it” is one thing. Ten eggs are “them”.',
                    vi: '“it” chỉ một món, nên bác đưa đúng một quả. Cả hộp trứng là “them”.',
                },
            },
            { says: 'Pass her them.', line: puzzled('binh'), because: RARE },
        ],
        otherwise: { line: sorry('binh'), because: ORDER },
        page: 1,
    }),
    turn('minh', {
        id: 'ball',
        item: { en: 'The ball', vi: 'Quả bóng' },
        why: {
            en: 'The cat wants the fish. Minh has a ball: tell him what to do with it.',
            vi: 'Mèo sắp tới bể cá! Minh có quả bóng: bảo Minh dụ con mèo bằng quả bóng.',
        },
        meaning: 'Ném quả bóng cho con mèo.',
        end: '.',
        pieces: ['the cat', 'throw', 'to', 'the ball'],
        answer: ['throw', 'the ball', 'to', 'the cat'],
        also: [['throw', 'the cat', 'the ball']],
        reply: said.likes,
        because: {
            en: 'The ball flies, the cat gets it. “Throw the cat the ball” says the same.',
            vi: 'Bóng là thứ bay đi, mèo là kẻ nhận. “Throw the cat the ball” cũng cùng nghĩa: mèo nhận bóng.',
        },
        near: [
            {
                says: 'Throw the cat to the ball.',
                line: minh(
                    'I am not throwing a cat!',
                    'Mình không ném mèo đâu!',
                ),
                because: {
                    en: 'now the cat flies! The word after “throw” is what flies.',
                    vi: 'câu này là ném con mèo! Nói đồ trước thì món bay đi đứng ngay sau “throw”.',
                },
            },
        ],
        otherwise: { line: sorry('minh'), because: ORDER },
        page: 0,
    }),
    turn('binh', {
        id: 'label',
        item: { en: 'The label', vi: 'Cái nhãn' },
        why: {
            en: 'Mr. Binh cannot read it. Mrs. Sau has dry glasses.',
            vi: 'Nhãn trên bể nhoè, kính bác Bình ướt. Bà Sáu có kính: bảo bác đưa nhãn cho bà xem.',
        },
        meaning: 'Cho bà ấy xem cái nhãn.',
        end: '.',
        pieces: ['her', 'to', 'the label', 'show'],
        answer: ['show', 'her', 'the label'],
        also: [['show', 'the label', 'to', 'her']],
        reply: said.seven,
        because: {
            en: '“show” works like “give”: show her the label, or show the label to her.',
            vi: '“show” dùng y như “give”: “show her the label” hoặc “show the label to her”. “her” là bà Sáu.',
        },
        near: [
            {
                says: 'Show her to the label.',
                line: binh(
                    'Label, this is Mrs. Sau.',
                    'Nhãn ơi, đây là bà Sáu.',
                ),
                because: {
                    en: 'now the label gets to see her. After “to” comes the one who looks.',
                    vi: 'câu này là dắt bà Sáu cho cái nhãn xem! Sau “to” phải là người xem.',
                },
            },
        ],
        otherwise: { line: sorry('binh'), because: ORDER },
        page: 0,
    }),
    turn('sau', {
        id: 'tank',
        item: { en: 'The fish tank', vi: 'Bể cá' },
        why: {
            en: 'It is heavy for her. Bu and Linh take it: tell her.',
            vi: 'Bể nặng quá với bà. Bu và Linh cùng đỡ: bảo bà đưa bể cho hai đứa mình.',
        },
        meaning: 'Đưa nó cho tụi cháu.',
        end: '.',
        pieces: ['us', 'give', 'them', 'to', 'it', 'we'],
        answer: ['give', 'it', 'to', 'us'],
        reply: said.coming,
        because: {
            en: 'One tank is “it”. Bu and Linh are “us”, because Bu is speaking.',
            vi: 'Một cái bể là “it”. Bu nói về mình và Linh nên dùng “us”, không dùng “we” vì đứng sau “to”.',
        },
        near: [
            {
                says: 'Give it to them.',
                line: sau(
                    "To them? They're too small!",
                    'Cho chúng nó? Chúng nó bé quá!',
                ),
                because: {
                    en: '“them” is other people, or two birds. Bu and Linh are “us”.',
                    vi: '“them” là những kẻ khác: bà nhìn sang hai con chim! Bu và Linh thì phải là “us”.',
                },
            },
            { says: 'Give us it.', line: puzzled('sau'), because: RARE },
        ],
        otherwise: { line: sorry('sau'), because: ORDER },
        page: 1,
    }),
];

/** What Linh wants to hear. All are good English, one is true. */
export type AnswerId = 'yours' | 'mine' | 'his';
export const answers: readonly {
    id: AnswerId;
    text: Text;
    reply?: Line;
    because: Text;
}[] = [
    {
        id: 'mine',
        text: {
            en: "They're mine. I feed them.",
            vi: 'Của mình. Mình cho chúng ăn.',
        },
        reply: linh(
            'Really? What are their names?',
            'Thật à? Tên chúng là gì?',
        ),
        because: {
            en: '“mine” is Bu’s. But the label says Linh.',
            vi: '“mine” là của người đang nói, tức là của Bu. Nhưng nhãn ghi tên Linh mà.',
        },
    },
    {
        id: 'yours',
        text: {
            en: "They're yours. You feed them.",
            vi: 'Của cậu. Cậu cho chúng ăn mà.',
        },
        because: {
            en: 'You speak to Linh, so her fish are “yours”.',
            vi: 'Bu đang nói với Linh, nên cá của Linh là “yours”, của cậu. Nhãn trên bể cũng ghi tên Linh.',
        },
    },
    {
        id: 'his',
        text: {
            en: "They're his. He feeds them.",
            vi: 'Của anh ấy. Anh ấy cho chúng ăn.',
        },
        reply: minh(
            "Me? I can't even feed myself.",
            'Mình á? Nuôi thân mình còn chưa xong.',
        ),
        because: {
            en: '“his” is Minh’s. He is only standing here.',
            vi: '“his” là của Minh. Minh chỉ đứng đây thôi, nhãn ghi tên Linh.',
        },
    },
];

export const tip: Text = {
    en: 'They do exactly what you say, word for word. Say who gets what.',
    vi: 'Mọi người làm đúng từng chữ bạn nói. Nói rõ đưa cái gì, cho ai.',
};
export const grammar = [
    {
        title: { en: 'Who gets what?', vi: 'Đưa cái gì cho ai?' },
        note: {
            en: 'The person first: give Minh the mirror. The thing first, with “to”: give the mirror to Minh. The same with pass, throw, show.',
            vi: 'Nói người trước, không cần “to”: give Minh the mirror. Nói đồ trước thì thêm “to”: give the mirror to Minh. Các từ pass, throw, show cũng vậy.',
        },
    },
    {
        title: {
            en: 'it, them, him, her, us',
            vi: 'nó, chúng, anh ấy, cô ấy, chúng mình',
        },
        note: {
            en: 'One thing is “it”, many are “them”. After a verb or “to”: me, you, him, her, us, them. With “it” and “them” the thing comes first: pass it to her.',
            vi: 'Một món là it, nhiều món là them. Sau động từ hay “to” dùng: me, you, him, her, us, them. Đồ là it hay them thì nói đồ trước: pass it to her.',
        },
    },
    {
        title: {
            en: 'mine, yours, his, hers',
            vi: 'của mình, của bạn, của anh ấy, của cô ấy',
        },
        note: {
            en: 'my fish = mine, your fish = yours, his fish = his, her fish = hers, our fish = ours, their fish = theirs.',
            vi: 'Đứng một mình, không có danh từ phía sau: my fish = mine, your fish = yours, her fish = hers, our fish = ours, their fish = theirs.',
        },
    },
] as const;
