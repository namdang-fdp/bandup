/** What is said in chapter 2, and why each answer is right or wrong. */
import type { Line, Text } from '../../../data/types';
import type { Ask } from '../kit/ask';
import { bay, bu, colonel, duy, pip } from '../kit/lines';
import type { FormId } from '../place/forms';

const t = (en: string, vi: string): Text => ({ en, vi });

export const said = {
    hello: [
        bay(
            "You need a rope, a lantern and some honey? Take them, dear. I'm too old to climb.",
            'Cần dây, đèn với mật ong hả? Cứ lấy đi cháu. Bà già rồi, không trèo nổi.',
        ),
        bay(
            "But be careful. Colonel doesn't like guests.",
            'Mà coi chừng. Đại Tá không thích khách đâu.',
        ),
        colonel('HONK!', 'Két!'),
    ],
    key: [
        bay(
            'The back gate? Colonel has the key. Good luck!',
            'Cổng sau hả? Đại Tá giữ chìa khoá. Chúc may mắn!',
        ),
        bu(
            "He'll never let me come close.",
            'Nó không đời nào cho mình tới gần.',
        ),
    ],
    out: colonel('HONK! HONK!', 'Két! Két!'),
    end: [
        bay(
            'He gave you the key? He has never given me anything!',
            'Nó đưa chìa khoá cho cháu á? Nó chưa từng đưa bà cái gì!',
        ),
        pip(
            'I wish I were brave like you, Bu.',
            'Ước gì mình gan như bạn, Bu.',
        ),
        bu(
            'Pip, what do you know about the bridge?',
            'Pip, bạn biết gì về cây cầu?',
        ),
        pip(
            'Nothing! I wish I knew nothing.',
            'Không biết gì hết! Ước gì mình không biết gì.',
        ),
    ],
};

/* Three wishes, four things */

export type GiftId = 'torch' | 'glasses' | 'fan' | 'map';
export const GIFTS: Record<GiftId, Text> = {
    fan: t('a hand fan', 'cái quạt tay'),
    map: t('a map', 'bản đồ'),
    glasses: t('reading glasses', 'kính lão'),
    torch: t('a small torch', 'đèn pin nhỏ'),
};
export const GIFT_IDS = Object.keys(GIFTS) as GiftId[];
export type WisherId = 'pip' | 'bay' | 'duy';
export const wishes: Record<
    WisherId,
    { wish: Line; gift: GiftId; wrong: Line; why: Text; no: Text }
> = {
    pip: {
        wish: pip(
            'I wish I had a light. My hole is so dark.',
            'Ước gì mình có cái đèn. Hang mình tối lắm.',
        ),
        gift: 'torch',
        wrong: pip(
            "Nice, but I still can't see!",
            'Đẹp đó, mà mình vẫn không thấy gì!',
        ),
        why: t(
            '"I wish I had a light": Pip has no light now.',
            '"I wish I had a light": Pip đang không có đèn, nên mới ước. Đèn pin là đúng món.',
        ),
        no: t(
            'Pip wishes for something against the dark. What gives light?',
            'Pip nói "a light" và "so dark". Món nào làm cho sáng?',
        ),
    },
    bay: {
        wish: bay(
            'I wish I could read this letter. The words are so small!',
            'Ước gì bà đọc được lá thư này. Chữ nhỏ quá!',
        ),
        gift: 'glasses',
        wrong: bay(
            'Thank you, dear. But the words are still small.',
            'Cảm ơn cháu. Mà chữ vẫn nhỏ.',
        ),
        why: t(
            '"I wish I could read": she cannot read it now. Glasses help.',
            '"I wish I could read": bây giờ bà không đọc được. Có kính là đọc được ngay.',
        ),
        no: t(
            'She wants to read small words. What makes them bigger?',
            'Bà muốn "read" mà chữ "so small". Món nào giúp mắt?',
        ),
    },
    duy: {
        wish: duy('I wish I knew the way home.', 'Ước gì mình biết đường về.'),
        gift: 'map',
        wrong: duy(
            "Thanks. I'm still lost, though.",
            'Cảm ơn nha. Mà mình vẫn lạc.',
        ),
        why: t(
            '"I wish I knew": he does not know the way now. A map shows it.',
            '"I wish I knew": Duy đang không biết đường. Có bản đồ là biết.',
        ),
        no: t(
            'He talks about "the way home". What shows a way?',
            'Duy nói "the way home" là đường về nhà. Món nào chỉ đường?',
        ),
    },
};
export const WISHERS = Object.keys(wishes) as WisherId[];

/* If I were … */

export type ItemId = 'lantern' | 'rope' | 'honey';
export type AskId = ItemId | 'key';
export const ITEMS: readonly ItemId[] = ['lantern', 'rope', 'honey'];
export const FORM: Record<AskId, FormId> = {
    lantern: 'tall',
    rope: 'wings',
    honey: 'flower',
    key: 'goose',
};
export const NAMES: Record<ItemId | 'key', Text> = {
    lantern: t('the lantern', 'đèn lồng'),
    rope: t('the rope', 'cuộn dây'),
    honey: t('the honey', 'hũ mật ong'),
    key: t('the key', 'chìa khoá'),
};
/** What Bu is right now. */
export const FORM_NAMES: Record<AskId, Text> = {
    lantern: t('Bu has long legs', 'Bu đang có chân dài'),
    rope: t('Bu has wings', 'Bu đang có cánh'),
    honey: t('Bu is a flower', 'Bu đang là bông hoa'),
    key: t('Bu is a goose', 'Bu đang là ngỗng'),
};

const UNREAL = t(
    'It is not true now, only imagined: "were" and "could" go back one step into the past.',
    'Chuyện không có thật bây giờ: "If I were…" lùi về quá khứ, kết quả dùng "could".',
);
const PRESENT = t(
    'In the present it would be true already. Imagine: go back into the past.',
    'Để ở hiện tại thì thành chuyện có thật. Đang tưởng tượng thì phải lùi về quá khứ.',
);
const to = { who: 'pip', pose: 'smirk', wrong: 'sad' } as const;
export const asks: Record<AskId, Ask> = {
    lantern: {
        id: 'lantern',
        to,
        item: NAMES.lantern,
        why: t(
            'The roof is too high. Imagine you are taller, and you will be.',
            'Mái nhà cao quá. Tưởng tượng mình cao hơn thì với tới cái đèn.',
        ),
        pieces: [
            'I am taller',
            'If',
            'I could reach the lantern',
            'I were taller',
            'I can reach the lantern',
        ],
        answer: ['If', 'I were taller', 'I could reach the lantern'],
        also: [['I could reach the lantern', 'If', 'I were taller']],
        meaning: 'Nếu mình cao hơn thì mình với tới cái đèn rồi.',
        wrong: [
            {
                pieces: ['I am taller', 'I can reach the lantern'],
                line: pip(
                    "You aren't taller. You're imagining it!",
                    'Bạn đâu có cao hơn. Bạn đang tưởng tượng mà!',
                ),
                why: PRESENT,
            },
        ],
        because: UNREAL,
        page: 0,
    },
    rope: {
        id: 'rope',
        to,
        item: NAMES.rope,
        why: t(
            'The rope lies on the island in the pond. Imagine a way to fly there.',
            'Cuộn dây nằm giữa ao, mà Bu không có cánh. Tưởng tượng là có đi.',
        ),
        pieces: [
            'I could fly across the pond',
            'I have wings',
            'If',
            'I had wings',
        ],
        answer: ['If', 'I had wings', 'I could fly across the pond'],
        also: [['I could fly across the pond', 'If', 'I had wings']],
        meaning: 'Nếu mình có cánh thì mình bay qua ao được.',
        wrong: [
            {
                pieces: ['I have wings'],
                line: pip(
                    "You haven't got wings. Dream a little more!",
                    'Bạn làm gì có cánh. Mơ thêm chút nữa!',
                ),
                why: PRESENT,
            },
        ],
        because: t(
            'You have no wings, so "have" goes back to "had", and "can" to "could".',
            'Bu không có cánh thật, nên "have" lùi thành "had", "can" lùi thành "could".',
        ),
        page: 0,
    },
    honey: {
        id: 'honey',
        to,
        item: NAMES.honey,
        why: t(
            'The jar is behind the hives, and bees only like flowers. Imagine you are one.',
            'Hũ mật ở sau thùng ong, mà ong chỉ thích hoa. Tưởng tượng mình là hoa.',
        ),
        pieces: [
            "the bees won't be angry",
            "the bees wouldn't be angry",
            'I were a flower',
            'If',
        ],
        answer: ['If', 'I were a flower', "the bees wouldn't be angry"],
        also: [["the bees wouldn't be angry", 'If', 'I were a flower']],
        meaning: 'Nếu mình là bông hoa thì ong đâu có giận.',
        wrong: [
            {
                pieces: ["the bees won't be angry"],
                line: pip(
                    'They will if you talk like that!',
                    'Nói vậy là tụi nó giận đó!',
                ),
                why: t(
                    '"Won\'t" is for what really comes. For a dream it is "wouldn\'t".',
                    '"Won\'t" nói chuyện sẽ xảy ra thật. Đang tưởng tượng thì dùng "wouldn\'t".',
                ),
            },
        ],
        because: t(
            '"Were" for everybody, also after "I", and "wouldn\'t" for the result.',
            'Tưởng tượng thì "were" dùng cho mọi người, kể cả "I". Kết quả dùng "wouldn\'t".',
        ),
        page: 0,
    },
    key: {
        id: 'key',
        to,
        item: NAMES.key,
        why: t(
            'Colonel has the key and trusts only geese. Imagine you are one of them.',
            'Đại Tá giữ chìa khoá và chỉ tin ngỗng. Tưởng tượng mình là ngỗng đi.',
        ),
        pieces: [
            'he trusts me',
            'I were a goose',
            'I am a goose',
            'If',
            'he would trust me',
        ],
        answer: ['If', 'I were a goose', 'he would trust me'],
        also: [['he would trust me', 'If', 'I were a goose']],
        meaning: 'Nếu mình là ngỗng thì nó đã tin mình.',
        wrong: [
            {
                pieces: ['I am a goose', 'he trusts me'],
                line: pip(
                    "You're not a goose. Not yet!",
                    'Bạn đâu phải ngỗng. Chưa phải!',
                ),
                why: PRESENT,
            },
        ],
        because: t(
            'Bu is no goose, so: "If I were…, he would…".',
            'Bu đâu phải ngỗng thật, nên là "If I were…, he would…".',
        ),
        page: 0,
        aloud: [
            'If I were a goose, he would trust me.',
            'If I were a bird, I would fly home.',
            'If I were a cat, I would sleep here.',
        ],
    },
};

export const hints = {
    wish: t(
        'Everybody wishes for what they do not have. Give them that, and the gate opens.',
        'Ai cũng ước thứ mình đang không có. Đưa đúng món cả ba cần thì cổng vườn mở.',
    ),
    open: t(
        'The gate is open. Hide in the flowers when Colonel looks.',
        'Cổng mở rồi! Đại Tá quay lưng thì đi, sắp quay lại thì chui vào bụi hoa.',
    ),
    seen: t(
        'Colonel has seen Bu. Be in the flowers before he turns around.',
        'Đại Tá thấy Bu rồi. Phải vào bụi hoa trước khi nó quay lại.',
    ),
    thrown: t(
        'Out you go. What you have taken stays yours.',
        'Bị lùa ra cổng. Món đã lấy vẫn là của Bu, vào lại thôi.',
    ),
    slow: t(
        'Too slow: Colonel gets suspicious. Now take all the time you need.',
        'Lâu quá, Đại Tá sinh nghi. Giờ cứ ghép tiếp, không tính giờ nữa.',
    ),
    lantern: t(
        'Much too high. Go into the flowers next to the house and imagine something.',
        'Cao quá, với không tới. Vào bụi hoa cạnh nhà rồi tưởng tượng mình cao hơn.',
    ),
    pond: t(
        'Water. Go into the flowers in front of the pond and imagine something.',
        'Nước sâu lắm. Vào bụi hoa trước ao rồi tưởng tượng cách bay qua.',
    ),
    stung: t(
        'The bees are angry: you are no flower. Go into the flowers next to the hives.',
        'Ong giận rồi, vì Bu đâu phải hoa. Vào bụi hoa cạnh thùng ong trước đã.',
    ),
    over: t(
        'The dream is over. In the flowers you can say it again.',
        'Hết phép rồi. Vào lại bụi hoa là nói lại được ngay.',
    ),
    wet: t(
        'The wings are gone in the middle of the pond! Say it again in the flowers.',
        'Hết cánh giữa ao! Vào bụi hoa nói lại câu đó nhé.',
    ),
    strange: t(
        'Colonel looks at you and does not know you. Good!',
        'Đại Tá nhìn mà không nhận ra Bu. Hay quá!',
    ),
    bucket: t(
        'Food! Colonel is busy for a moment.',
        'Có cám! Đại Tá bận ăn một lúc, đi nhanh nào.',
    ),
    line: t(
        'Now walk behind Colonel: not too far, no running, and stop when he stops.',
        'Giờ đi sát sau lưng Đại Tá: không chạy, nó dừng thì mình dừng.',
    ),
    far: t(
        'Too far behind him. Stay close, and begin again.',
        'Rời hàng xa quá. Đứng lại sau lưng nó để đi lại từ đầu.',
    ),
    moved: t(
        'He stopped, and you went on. Let go of the keys when he stops.',
        'Nó dừng mà Bu còn đi. Thấy nó dừng là buông phím nhé.',
    ),
    ran: t(
        'Geese do not run. Walk, without Shift.',
        'Ngỗng không chạy. Đi bộ thôi, đừng giữ Shift.',
    ),
    trust: t(
        'Colonel bows and gives you the key. He trusts you now!',
        'Đại Tá cúi đầu, đưa chìa khoá. Giờ nó tin Bu thật rồi!',
    ),
};

export const goals = {
    wishes: (n: number) =>
        t(`Find out who needs what · ${n}/3`, `Hỏi xem ai cần gì · ${n}/3`),
    items: (n: number) =>
        t(
            `Get the rope, the lantern and the honey while Colonel looks away · ${n}/3`,
            `Lấy dây, đèn và mật ong lúc Đại Tá quay lưng · ${n}/3`,
        ),
    key: t('Get the key of the back gate', 'Lấy chìa khoá cổng sau'),
    line: t('Walk in line behind Colonel', 'Đi sát sau lưng Đại Tá'),
    gate: t('Open the back gate', 'Mở cổng sau'),
};
export const quest = t(
    'A rope, a light and honey for the bridge',
    'Dây, đèn và mật ong để sửa cầu',
);
export const grammar = [
    {
        title: t('Only imagined', 'Chỉ là tưởng tượng'),
        note: t(
            'If I had wings, I could fly across the pond.',
            'If + quá khứ, would / could + động từ: chuyện không có thật bây giờ.',
        ),
    },
    {
        title: t('If I were', 'If I were'),
        note: t(
            'If I were a goose, he would trust me.',
            'Với "be", dùng "were" cho mọi người là an toàn nhất.',
        ),
    },
    {
        title: t('I wish', 'Ước cho bây giờ'),
        note: t(
            'I wish I had a light.',
            'I wish + quá khứ: mình đang không có điều đó.',
        ),
    },
];
export const ending = {
    title: t('Three things in the bag!', 'Đủ ba món rồi!'),
    who: 'colonel' as const,
    pose: 'shy' as const,
    known: [
        t(
            'Who needed what, and how to talk to a goose.',
            'Ai cần gì, và cách làm quen một con ngỗng.',
        ),
        t(
            'Bu has the rope, the lantern and the honey.',
            'Bu đã có dây, đèn và mật ong.',
        ),
    ],
    open: [t('What did Pip see last night?', 'Đêm qua Pip đã thấy gì?')],
    next: t('Ask Duy and Pip at the camp.', 'Về trại, hỏi tiếp Duy và Pip.'),
};
