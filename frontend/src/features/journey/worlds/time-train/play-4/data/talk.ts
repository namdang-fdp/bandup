/** Chapter 4, word for word from the script. */
import type { Line, Text } from '../../../../data/types';
import { told } from '../../play-1/data/talk';
import type { Ask, Slip } from '../../place/logic/ask';

export const said = {
    torn: {
        who: 'bu',
        en: 'Somebody has torn these pages out of a notebook.',
        vi: 'Có người đã xé mấy trang này khỏi cuốn sổ.',
    },
    flew: {
        who: 'an',
        en: 'One flew past my window! Pebble tried to eat it.',
        vi: 'Một trang bay qua cửa sổ mình! Pebble định ăn nó.',
    },
    lamp: {
        who: 'vy',
        en: 'That lamp is older than me. Look behind it.',
        vi: 'Cái đèn đó còn già hơn chị. Nhìn sau nó xem.',
    },
    maybe: {
        who: 'bu',
        en: 'Maybe. But his notes say something about the place.',
        vi: 'Có thể. Nhưng sổ của chú nói về chỗ đứng.',
    },
    earlier: {
        who: 'bu',
        en: 'The train left at five. He did it earlier.',
        vi: 'Tàu chạy lúc năm giờ. Chú làm sớm hơn.',
    },
    weren: {
        who: 'bu',
        en: "Mr. Quang, you weren't in the first carriage.",
        vi: 'Chú Quang, lúc đó chú không ở toa đầu.',
    },
    roof: {
        who: 'quang',
        en: "I... I haven't checked the roof yet. Excuse me!",
        vi: 'Chú... chú chưa soát nóc tàu. Xin phép nhé!',
    },
    ladder: {
        who: 'khoa',
        en: 'He has gone up the ladder! Be careful, Bu!',
        vi: 'Chú ấy leo thang lên rồi! Cẩn thận nhé Bu!',
    },
    right: {
        who: 'quang',
        en: 'Are you all right? Good!',
        vi: 'Cháu có sao không? Tốt!',
    },
    never: {
        who: 'quang',
        en: "Never. I've looked at that picture for thirty years.",
        vi: 'Chưa bao giờ. Chú ngắm bức ảnh đó ba mươi năm rồi.',
    },
    turns: {
        who: 'quang',
        en: 'The train always turns around before I can walk to the beach.',
        vi: 'Tàu luôn quay đầu trước khi chú kịp đi ra bãi biển.',
    },
    wish: {
        who: 'quang',
        en: 'This is my last trip. I wanted one more day, so I made a wish.',
        vi: 'Đây là chuyến cuối của chú. Chú muốn thêm một ngày, nên chú đã ước.',
    },
    who: {
        who: 'bu',
        en: 'Who heard your wish?',
        vi: 'Ai đã nghe điều ước của chú?',
    },
    did: {
        who: 'hourglass',
        en: "I did. He asked for more time. I'm very good at more time.",
        vi: 'Ta. Ông ấy xin thêm thời gian. Khoản đó thì ta giỏi lắm.',
    },
    wind: {
        who: 'quang',
        en: 'The wind is loud. Ask me again.',
        vi: 'Gió to quá. Hỏi lại chú đi.',
    },
} as const satisfies Record<string, Line>;

/* The notebook */

export type Page = {
    time: string;
    /** To read, and what it means. */
    en: string;
    vi: string;
    /** Where it was. */
    from: Text;
    /** How you know that it was there. */
    found: Text;
};
export const PAGES: readonly Page[] = [
    {
        time: '4:40',
        en: "4:40. I have cleaned the seats, but I haven't cleaned the big window in carriage two yet.",
        vi: '4:40. Đã lau ghế, nhưng chưa lau cửa sổ lớn ở toa hai.',
        from: { en: "Mr. Quang's room", vi: 'Buồng chú Quang' },
        found: {
            en: 'A page of his duty notebook. Each page names a place. The wind may have carried the next one there.',
            vi: 'Đây là sổ trực của chú Quang. Mỗi trang nhắc tới một chỗ, trang tiếp theo mắc ở chỗ đó. Đọc rồi tới tìm nhé.',
        },
    },
    {
        time: '4:50',
        en: '4:50. The boy with the turtle came early, and I gave him a carrot. Then I took the old lamp to the kitchen.',
        vi: '4:50. Cậu bé có con rùa tới sớm, mình cho cậu một củ cà rốt. Rồi mình mang cái đèn cũ vào bếp.',
        from: { en: 'Big window, carriage 2', vi: 'Cửa sổ lớn, toa 2' },
        found: {
            en: '“I haven’t cleaned the big window yet”: it was still dirty, and the page stuck to it. This one names another place.',
            vi: '“Haven’t cleaned … yet” là chưa lau. Kính còn dính nên trang này mắc lại đó. Trang này lại nhắc tới một chỗ khác.',
        },
    },
    {
        time: '4:55',
        en: "4:55. I opened the clock, but I couldn't do it. The passengers were arriving, so I hid the key under the hourglass.",
        vi: '4:55. Mình mở đồng hồ ra, nhưng không làm được. Khách đang tới, nên mình giấu chìa khoá dưới đồng hồ cát.',
        from: { en: 'Old lamp, kitchen', vi: 'Đèn cũ, trong bếp' },
        found: {
            en: '“Then I took the old lamp to the kitchen”: that is why it stands here. One more page is missing.',
            vi: '“Took the old lamp to the kitchen” là đã mang đèn vào bếp, nên trang này kẹt sau đèn. Chỉ còn thiếu một trang.',
        },
    },
    {
        time: '5:20',
        en: '5:20. Tunnel. I was in the dining car. I took the hands. I only wanted one more day.',
        vi: '5:20. Hầm. Mình ở toa ăn. Mình lấy hai cái kim. Mình chỉ muốn thêm một ngày.',
        from: { en: 'Under the hourglass', vi: 'Dưới đồng hồ cát' },
        found: {
            en: '“I hid the key under the hourglass”: the page was there too. That is all four.',
            vi: '“Hid the key under the hourglass”: chìa khoá và trang cuối cùng nằm dưới đồng hồ cát. Đủ bốn trang rồi!',
        },
    },
];

/* Where you can look */

export type PlaceId =
    | 'first'
    | 'small'
    | 'big'
    | 'dining'
    | 'table'
    | 'clock'
    | 'glass'
    | 'pot'
    | 'bread'
    | 'lamp';
/** Which page is there. */
export const HIDES: Partial<Record<PlaceId, number>> = {
    big: 1,
    lamp: 2,
    glass: 3,
};
/** Nothing there: what it is, and what to read again. */
export const nothing: Record<PlaceId, Text> = {
    first: {
        en: 'This window is in carriage one, and it is clean.',
        vi: 'Cửa sổ này ở toa một, và đã lau sạch. Không có trang nào.',
    },
    small: {
        en: 'This window is small, and there is nothing here.',
        vi: 'Cửa sổ này nhỏ, không có gì mắc ở đây.',
    },
    big: {
        en: 'Only a dirty window now.',
        vi: 'Cửa sổ lớn ở toa hai. Ở đây không còn gì nữa.',
    },
    dining: {
        en: 'This window is in the dining car. No page here.',
        vi: 'Cửa sổ này ở toa ăn. Không có trang nào.',
    },
    table: {
        en: 'Flowers and a plate. No page here.',
        vi: 'Chỉ có lọ hoa và cái đĩa. Không có trang nào.',
    },
    clock: {
        en: 'The great clock. Nothing is stuck behind it.',
        vi: 'Đồng hồ lớn. Không có gì kẹt ở đây.',
    },
    glass: {
        en: 'The hourglass. Nothing is under it yet.',
        vi: 'Đồng hồ cát. Giờ chưa thấy gì dưới này.',
    },
    pot: {
        en: 'Only soup. No page here.',
        vi: 'Chỉ có súp. Không có trang nào.',
    },
    bread: {
        en: 'Only bread. No page here.',
        vi: 'Chỉ có bánh mì. Không có trang nào.',
    },
    lamp: {
        en: 'An old lamp. Nothing is behind it yet.',
        vi: 'Một cái đèn cũ. Giờ chưa thấy gì sau đèn.',
    },
};

/* What does not fit */

export const claim = told.quang;
/** The parts of what he said in the tunnel. */
export const PARTS: readonly (Text & { wrong?: boolean; note: Text })[] = [
    {
        en: 'I was checking tickets',
        vi: 'Chú đang soát vé',
        note: {
            en: 'His notes do not say anything about tickets. Look at the place.',
            vi: 'Sổ không nhắc gì tới việc soát vé, nên chưa biết đúng hay sai. So xem chú đứng ở đâu.',
        },
    },
    {
        en: 'in the first carriage.',
        vi: 'ở toa đầu.',
        wrong: true,
        note: {
            en: '“I was in the dining car”, says page 4. He could not be in both places at 5:20.',
            vi: 'Trang 4 viết “I was in the dining car”: lúc 5:20 chú ở toa ăn, không phải toa đầu. Hai chỗ này không thể cùng đúng.',
        },
    },
    {
        en: "I didn't see anything.",
        vi: 'Chú không thấy gì cả.',
        note: {
            en: 'His notes do not say what he saw. Look at the place.',
            vi: 'Sổ không viết chú thấy gì, nên chưa biết đúng hay sai. So xem chú đứng ở đâu.',
        },
    },
];

/* Sentences */

const order = (who: Line, en: string, vi: string): Slip => ({
    line: who,
    note: { en, vi },
});
export const asks: Record<'opened' | 'sea' | 'why', Ask> = {
    opened: {
        id: 'opened',
        item: { en: 'The train left at five', vi: 'Năm giờ tàu chạy' },
        why: {
            en: 'Page 3, at 4:55. Say what was already done when the train left.',
            vi: 'Trang 3 ghi lúc 4:55. Nói xem trước khi tàu chạy, chú đã làm gì với đồng hồ.',
        },
        meaning: 'Chú ấy đã mở đồng hồ trước khi tàu chạy.',
        end: '.',
        pieces: [
            'before the train left',
            'had opened',
            'he',
            'the clock',
            'has opened',
        ],
        answer: ['he', 'had opened', 'the clock', 'before the train left'],
        also: [['before the train left', 'he', 'had opened', 'the clock']],
        replies: [],
        because: {
            en: 'He opened it at 4:55, the train left at 5:00. The earlier one takes “had”.',
            vi: 'Mở đồng hồ lúc 4:55, tàu chạy lúc 5:00. Việc xảy ra trước dùng “had opened”.',
        },
        slips: [
            {
                pieces: [
                    ['he', 'has opened', 'the clock', 'before the train left'],
                    ['before the train left', 'he', 'has opened', 'the clock'],
                ],
                line: said.earlier,
                note: {
                    en: '“Has opened” goes with now. This was before another thing in the past: had opened.',
                    vi: '“Has opened” là nói tới bây giờ. Ở đây là trước một việc trong quá khứ (tàu chạy), nên dùng “had opened”.',
                },
            },
            order(
                said.earlier,
                'Who + had opened + what. “Before the train left” stays together.',
                'Ai + had opened + cái gì. Cụm “before the train left” đứng ở đầu hoặc ở cuối câu.',
            ),
        ],
        page: 0,
    },
    sea: {
        id: 'sea',
        item: { en: 'The picture of the sea', vi: 'Bức ảnh biển' },
        why: {
            en: 'He looks at the picture of the sea. Ask whether he has been there, at any time in his life.',
            vi: 'Chú đang nhìn bức ảnh biển. Hỏi xem trong đời chú đã thấy biển lần nào chưa.',
        },
        meaning: 'Chú đã bao giờ thấy biển chưa?',
        pieces: ['saw', 'ever', 'you', 'the sea', 'have', 'seen', 'did'],
        answer: ['have', 'you', 'ever', 'seen', 'the sea'],
        also: [['have', 'you', 'seen', 'the sea']],
        replies: [said.never, said.turns],
        because: {
            en: 'At any time until now: have you ever + past participle.',
            vi: 'Hỏi “từ trước tới giờ đã lần nào chưa” thì dùng “Have you ever” + V3: seen.',
        },
        slips: [
            {
                pieces: [
                    ['did', 'you', 'ever', 'saw', 'the sea'],
                    ['did', 'you', 'saw', 'the sea'],
                    ['did', 'you', 'seen', 'the sea'],
                    ['did', 'you', 'ever', 'seen', 'the sea'],
                ],
                line: said.wind,
                note: {
                    en: 'No day is meant, only his whole life until now: start with have. After “did” there is no saw or seen.',
                    vi: 'Hỏi cả đời chú cho tới giờ, không hỏi một ngày nào, nên mở đầu bằng “Have”. Sau “did” cũng không dùng “saw” hay “seen”.',
                },
            },
            {
                pieces: [
                    ['have', 'you', 'ever', 'saw', 'the sea'],
                    ['have', 'you', 'saw', 'the sea'],
                ],
                line: said.wind,
                note: {
                    en: 'After “have” comes the past participle: see, saw, seen.',
                    vi: 'Sau “have” là V3: see, saw, seen. “Saw” là quá khứ đơn.',
                },
            },
            order(
                said.wind,
                'A question: have + you + (ever) + seen + what.',
                'Câu hỏi đi theo thứ tự: Have + you + (ever) + V3 + cái gì.',
            ),
        ],
        page: 1,
    },
    why: {
        id: 'why',
        item: { en: 'The hands of the clock', vi: 'Hai cái kim' },
        why: {
            en: 'He took the hands at 5:20. Ask for the reason.',
            vi: 'Lúc 5:20 chú đã lấy hai cái kim. Hỏi chú lý do.',
        },
        meaning: 'Sao chú lấy hai cái kim?',
        pieces: ['took', 'did', 'the hands', 'you', 'have', 'why', 'take'],
        answer: ['why', 'did', 'you', 'take', 'the hands'],
        replies: [said.wish],
        because: {
            en: 'It was at 5:20, a finished time: did. And after “did” the verb is plain: take.',
            vi: 'Chuyện xảy ra lúc 5:20, đã xong, nên hỏi bằng “did”. Sau “did” động từ về nguyên mẫu: take.',
        },
        slips: [
            {
                pieces: [['why', 'did', 'you', 'took', 'the hands']],
                line: said.wind,
                note: {
                    en: '“Did” already shows the past. After it: take.',
                    vi: '“Did” đã là quá khứ rồi, nên sau đó dùng “take”, không dùng “took”.',
                },
            },
            {
                pieces: [
                    ['why', 'have', 'you', 'took', 'the hands'],
                    ['why', 'have', 'you', 'take', 'the hands'],
                ],
                line: said.wind,
                note: {
                    en: 'It was at 5:20: ask with did. “Have” would need taken.',
                    vi: 'Chuyện lúc 5:20 đã xong, hỏi bằng “did”. Dùng “have” thì phải là “taken”, mà ở đây không có.',
                },
            },
            order(
                said.wind,
                'Why + did + you + take + what.',
                'Câu hỏi đi theo thứ tự: Why + did + you + động từ + cái gì.',
            ),
        ],
        page: 2,
    },
};

/* On the roof */

export type Sign = {
    /** To read, in time. */
    en: string;
    vi: string;
    /** Done, and why. */
    right: Text;
    wrong: Text;
    /** Which key, or how to see it. It gives away nothing of the English. */
    help: Text;
};
export const SIGNS: readonly Sign[] = [
    {
        en: 'LOW BRIDGE! Stay down until you have passed the second light.',
        vi: 'Cầu thấp! Cúi người cho tới khi qua đèn thứ hai.',
        right: {
            en: '“Until you have passed the second light”: down, past both lights.',
            vi: '“Until you have passed the second light”: cúi cho tới khi qua đèn thứ hai. Qua an toàn!',
        },
        wrong: {
            en: '“Stay down until … the second light”: one light is not enough.',
            vi: '“Stay down until … the second light”: phải cúi cho tới khi qua đèn thứ hai, một đèn chưa đủ.',
        },
        help: { en: 'Hold S or ↓ to stay down', vi: 'Giữ S hoặc ↓ để cúi' },
    },
    {
        en: 'Jump after the bell has rung twice.',
        vi: 'Nhảy sau khi chuông đã kêu hai lần.',
        right: {
            en: '“After the bell has rung twice”: two rings first, then the jump.',
            vi: '“After the bell has rung twice”: chuông kêu đủ hai lần rồi mới nhảy. Đúng lúc!',
        },
        wrong: {
            en: '“Twice” is two times. Jump after the second ring.',
            vi: '“Twice” là hai lần. Chờ chuông kêu lần thứ hai rồi mới nhảy.',
        },
        help: { en: 'Space to jump', vi: 'Phím cách để nhảy' },
    },
    {
        en: 'Somebody has spilled soup on the left side.',
        vi: 'Có người đã làm đổ súp ở bên trái.',
        right: {
            en: '“Spilled soup on the left side”: so the right side was dry.',
            vi: '“Spilled soup on the left side”: súp đổ bên trái, nên bên phải khô ráo.',
        },
        wrong: {
            en: '“On the left side” is where the soup is. Take the other one.',
            vi: '“On the left side” là chỗ có súp. Chạy bên còn lại.',
        },
        help: {
            en: 'As Bu runs, left is the near side and right the far side',
            vi: 'Theo hướng Bu chạy: trái ở phía dưới màn hình, phải ở phía trên',
        },
    },
    {
        en: 'The ladder has moved. It is now behind the chimney.',
        vi: 'Cái thang đã dời chỗ. Giờ nó ở sau ống khói.',
        right: {
            en: '“It is now behind the chimney”: and there it was.',
            vi: '“It is now behind the chimney”: giờ thang ở sau ống khói. Xuống thôi!',
        },
        wrong: {
            en: '“Has moved”: the ladder is not in its old place any more.',
            vi: '“Has moved” là đã dời đi. Chỗ này chỉ còn dấu thang cũ.',
        },
        help: { en: 'E to climb down', vi: 'Tới chỗ cái thang rồi bấm E' },
    },
];
export const hatch: Text = {
    en: 'This hatch is locked. Read again where the ladder is now.',
    vi: 'Nắp này khoá rồi. Đọc lại xem giờ cái thang ở đâu.',
};

/* What to do */

export const quest: Text = {
    en: 'Who tore the notebook?',
    vi: 'Ai đã xé cuốn sổ trực?',
};
export const goals = {
    pages: (n: number): Text => ({
        en: `Collect the pages of the notebook · ${n}/4`,
        vi: `Nhặt các trang sổ trực · ${n}/4`,
    }),
    shut: { en: 'Shut the window first', vi: 'Đóng cửa sổ cho hết gió' },
    catch: { en: 'Pick up the page', vi: 'Nhặt trang giấy' },
    compare: {
        en: 'Compare the notebook with what he said in the tunnel',
        vi: 'So sổ trực với lời khai trong hầm',
    },
    meet: { en: 'Listen to Mr. Quang', vi: 'Nghe chú Quang nói' },
    climb: {
        en: 'Climb the ladder in the luggage car',
        vi: 'Leo thang ở toa hành lý',
    },
    roof: (n: number): Text => ({
        en: `Chase Mr. Quang on the roof · read the sign ${n + 1}/4`,
        vi: `Đuổi theo chú Quang trên nóc tàu · đọc biển ${n + 1}/4`,
    }),
    talk: { en: 'Ask him why', vi: 'Hỏi chú vì sao' },
};
export const words = {
    take: { en: 'Pick up', vi: 'Nhặt' },
    look: { en: 'Look here', vi: 'Tìm ở đây' },
    shut: { en: 'Shut the window', vi: 'Đóng cửa sổ' },
    climb: { en: 'Climb up', vi: 'Leo lên' },
    down: { en: 'Climb down', vi: 'Xuống thang' },
} satisfies Record<string, Text>;
export const thoughts = {
    start: {
        en: 'After the tunnel the hands of the clock are gone again. Somebody took them. There is a paper on the floor in front of Mr. Quang’s room.',
        vi: 'Tàu vừa qua hầm, và hai cái kim lại biến mất. Có người đã lấy chúng! Trước buồng chú Quang có tờ giấy rơi, xem thử nhé.',
    },
    wind: {
        en: 'It was stuck to the window! But the wind carries it away. Shut the window first.',
        vi: 'Trang giấy mắc ở cửa sổ! Nhưng gió thổi nó bay mất. Phải đóng cửa sổ trước đã.',
    },
    still: {
        en: 'No more wind. Now the page lies still.',
        vi: 'Hết gió rồi, trang giấy nằm yên. Nhặt thôi.',
    },
    compare: {
        en: 'In the tunnel he told me where he was. Page 4 tells it too. Let me compare them.',
        vi: 'Hồi trong hầm chú đã nói mình đứng ở đâu. Trang 4 cũng ghi. So hai bên xem có khớp không.',
    },
    climb: {
        en: 'He has the hands of the clock with him! The ladder is in the last carriage.',
        vi: 'Chú ấy cầm theo hai cái kim rồi! Cái thang ở toa cuối, toa hành lý.',
    },
    roof: {
        en: 'There is a sign on every carriage. Read it before you go on.',
        vi: 'Mỗi toa có một tấm biển báo trước thứ sắp tới. Đọc biển rồi hãy chạy.',
    },
    down: {
        en: 'He has stopped running. He stands in the dining car, in front of the picture of the sea.',
        vi: 'Chú không chạy nữa. Chú đứng ở toa ăn, trước bức ảnh biển. Tới hỏi chú đi.',
    },
} satisfies Record<string, Text>;

export const grammar: readonly { title: Text; note: Text }[] = [
    {
        title: { en: 'Before that: had', vi: 'Trước đó nữa: had + V3' },
        note: {
            en: 'He had opened the clock before the train left: 4:55 was before 5:00. “Has opened” would be about now.',
            vi: '“He had opened the clock before the train left.”: 4:55 trước 5:00, nên dùng had + V3. “Has opened” là nói tới bây giờ.',
        },
    },
    {
        title: { en: 'Have you ever...?', vi: 'Have you ever...?' },
        note: {
            en: 'At any time in your life until now: have you ever + past participle. Have you ever seen the sea?',
            vi: 'Hỏi từ trước tới giờ đã lần nào chưa: Have you ever + V3. “Have you ever seen the sea?”',
        },
    },
    {
        title: { en: 'Why did you...?', vi: 'Why did you...?' },
        note: {
            en: 'At a finished time: why did you + plain verb. Why did you take the hands?',
            vi: 'Chuyện đã xong, biết rõ lúc nào: Why did you + động từ nguyên mẫu. “Why did you take the hands?”',
        },
    },
];
export const tip: Text = {
    en: 'Every page of the notebook names the place where the next one is. On the roof, read the sign before you run.',
    vi: 'Mỗi trang sổ nhắc tới chỗ có trang tiếp theo. Trên nóc tàu, đọc biển trước rồi hãy chạy.',
};
