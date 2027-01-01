/** Everything that is said, written and asked on the way after the little printer. */
import type { Line, Text } from '../../../data/types';
import { say, t, type Ask } from '../kit/ask';
import type { Brief } from '../kit/desk';

export const quest = t(
    'Find out who changes the instructions',
    'Tìm xem ai sửa các tờ hướng dẫn',
);

/* The trail */

export type Side = 'left' | 'right';
export type Fork = {
    /** What the order says. */
    order: Text;
    left: string;
    right: string;
    way: Side;
    /** The sheet that says the same, in Vietnamese. */
    same: string;
    why: string;
    /** Why the other one is something else, next to a robot that does just that. */
    other: string;
};
export const forks: readonly Fork[] = [
    {
        order: t(
            'The boxes will be collected at six.',
            'Hộp sẽ được lấy lúc sáu giờ.',
        ),
        left: 'The boxes will collect someone at six.',
        right: 'Someone will collect the boxes at six.',
        way: 'right',
        same: 'Sáu giờ sẽ có người tới lấy các hộp.',
        why: 'Hộp được lấy (will be collected), vậy là có người tới lấy hộp. Cùng ý với đơn.',
        other: '"The boxes will collect someone" là mấy cái hộp đi đón người. Trong đơn thì hộp được người ta lấy.',
    },
    {
        order: t(
            'Each bottle must be wrapped in paper.',
            'Mỗi bình phải được gói giấy.',
        ),
        left: 'You must wrap each bottle in paper.',
        right: 'You must put paper in each bottle.',
        way: 'left',
        same: 'Bạn phải gói giấy cho từng cái bình.',
        why: '"Wrapped in paper" là giấy bọc bên ngoài. "You must wrap" chỉ nói thêm ai làm, ý vẫn vậy.',
        other: '"Put paper in each bottle" là nhét giấy vào trong bình. Trong đơn thì giấy bọc ở ngoài.',
    },
    {
        order: t(
            'The school was built by the villagers.',
            'Trường do dân làng xây.',
        ),
        left: 'The school built the villagers.',
        right: 'The villagers built the school.',
        way: 'right',
        same: 'Dân làng đã xây ngôi trường.',
        why: 'Người làm đứng sau "by": dân làng xây trường. Câu chủ động thì đưa người làm lên đầu.',
        other: '"The school built the villagers" là ngôi trường xây ra dân làng. Ai đứng sau "by" mới là người làm.',
    },
];

/* The chase */

/** From west to east: the floor, three belts, the floor. */
export type Lane = 0 | 1 | 2 | 3 | 4;
export type Call = {
    line: Line;
    /** You may be there when it happens. */
    safe: readonly Lane[];
    why: string;
    /** What happened to you, in short. */
    wrong: string;
};
export const calls: readonly Call[] = [
    {
        line: say(
            'thoa',
            'The red gate is being closed! Take the blue one!',
            'Cổng đỏ đang đóng lại! Đi cổng xanh!',
        ),
        safe: [3, 4],
        why: '"Is being closed" là đang được đóng ngay lúc này, nên phải qua cổng xanh.',
        wrong: '"Is being closed" là đang đóng ngay lúc này. Cổng đỏ sập trước mặt, phải qua cổng xanh (the blue one).',
    },
    {
        line: say(
            'vinh',
            'The left belt has been stopped. Jump on the right one!',
            'Băng trái bị dừng rồi. Nhảy qua băng phải!',
        ),
        safe: [3],
        why: '"Has been stopped" là đã bị dừng rồi. Chỉ có băng bên phải còn chạy tới.',
        wrong: '"Has been stopped": băng trái đã dừng. "The right one" là băng chuyền bên phải, nhảy qua đó mới kịp.',
    },
    {
        line: say(
            'bolt',
            'Boxes are being dropped on the right side. Stay left.',
            'Thùng đang được thả xuống bên phải. Đi bên trái.',
        ),
        safe: [0, 1],
        why: '"Are being dropped" là đang rơi xuống ngay lúc này, ở bên phải. Bên trái thì an toàn.',
        wrong: '"Are being dropped on the right side": thùng đang rơi bên phải. "Stay left" là ở lại bên trái.',
    },
    {
        line: say(
            'cuc',
            "The floor has just been washed! Don't leave the belt!",
            'Sàn vừa lau xong! Đừng rời băng chuyền!',
        ),
        safe: [1, 2, 3],
        why: '"Has just been washed" là vừa được lau xong, sàn còn ướt. Ở trên băng thì không trượt.',
        wrong: '"Has just been washed": sàn vừa lau xong nên trơn. Phải ở trên một trong ba băng chuyền.',
    },
];

/* What makes it sad */

export const talks: readonly (Ask & { says: Line })[] = [
    {
        id: 'read',
        says: say(
            'reword',
            'Nobody reads my sentences.',
            'Không ai đọc câu của tôi.',
        ),
        to: 'reword',
        item: t('“Nobody reads my sentences.”', '“Nobody reads my sentences.”'),
        why: t(
            'Say the same idea, and begin with the sentences.',
            'Nói lại cùng ý đó, bắt đầu từ mấy câu chữ của nó.',
        ),
        pieces: ['never read', 'are', 'never reading', 'your sentences'],
        answer: ['your sentences', 'are', 'never read'],
        end: '.',
        meaning: 'Câu của bạn không bao giờ được đọc.',
        right: 'Không ai đọc chúng = chúng không bao giờ được đọc: are + never + V3. Read có V3 cũng viết là read.',
        order: 'Bắt đầu bằng "your sentences", rồi "are", rồi "never" + V3.',
        slips: [
            {
                when: 'never reading',
                line: say(
                    'reword',
                    "My sentences can't read! They have no eyes.",
                    'Câu của tôi đâu biết đọc! Nó làm gì có mắt.',
                ),
                why: '"Are never reading" là câu chữ đi đọc. Câu được đọc thì dùng V3: "never read".',
            },
        ],
        page: 1,
    },
    {
        id: 'dark',
        says: say(
            'reword',
            'They put me in a dark room.',
            'Họ nhét tôi vào phòng tối.',
        ),
        to: 'reword',
        item: t(
            '“They put me in a dark room.”',
            '“They put me in a dark room.”',
        ),
        why: t(
            'It was done to him. Begin with "you".',
            'Nó là người bị. Nói lại, bắt đầu bằng "you".',
        ),
        pieces: ['in a dark room', 'put', 'you', 'were put'],
        answer: ['you', 'were put', 'in a dark room'],
        end: '.',
        meaning: 'Bạn đã bị đặt vào một căn phòng tối.',
        right: 'Họ làm, còn bạn bị: you were + V3. Put không đổi dạng: put, put, put.',
        order: 'Ai bị, rồi "were put", rồi ở đâu.',
        slips: [
            {
                when: 'put',
                line: say(
                    'reword',
                    'I put what in a dark room? I was inside!',
                    'Tôi nhét cái gì? Tôi ở trong đó mà!',
                ),
                why: '"You put" là bạn đi nhét thứ khác. Bạn bị nhét thì phải có "were": "were put".',
            },
        ],
        page: 1,
    },
    {
        id: 'thank',
        says: say(
            'reword',
            'Nobody has ever thanked me.',
            'Chưa ai từng cảm ơn tôi.',
        ),
        to: 'reword',
        item: t(
            '“Nobody has ever thanked me.”',
            '“Nobody has ever thanked me.”',
        ),
        why: t(
            'Nobody did it to him, until today. Begin with "you".',
            'Từ trước tới nay chưa ai làm điều đó cho nó. Bắt đầu bằng "you".',
        ),
        pieces: ['thanked', 'have never', 'been thanked', 'you'],
        answer: ['you', 'have never', 'been thanked'],
        end: '.',
        meaning: 'Bạn chưa bao giờ được cảm ơn.',
        right: 'Chưa ai từng cảm ơn bạn = bạn chưa từng được cảm ơn: have never been + V3.',
        order: 'Bắt đầu bằng "you", rồi "have never", rồi "been" + V3.',
        slips: [
            {
                when: 'thanked',
                line: say(
                    'reword',
                    "I have never thanked... Oh. That's true too. But try again.",
                    'Tôi chưa từng cảm ơn... Ờ, cũng đúng. Mà nói lại đi.',
                ),
                why: '"Have never thanked" là bạn chưa cảm ơn ai. Chưa được ai cảm ơn thì cần "been thanked".',
            },
        ],
        page: 2,
    },
];

export const said = {
    way: say(
        'reword',
        'Say it my way! The same idea, but with other words.',
        'Nói theo kiểu của tôi! Cùng ý, nhưng khác lời.',
    ),
    here: say(
        'reword',
        "You understood me. Here's the order.",
        'Bạn hiểu tôi. Đơn đây.',
    ),
    labels: say(
        'reword',
        'But two hundred labels have already been changed. By me.',
        'Nhưng hai trăm cái nhãn đã bị đổi rồi. Tôi đổi.',
    ),
    come: say(
        'reword',
        "I can't stop now. Nobody has ever beaten me at words. Come and try!",
        'Giờ tôi không dừng được. Chưa ai thắng tôi về chữ nghĩa. Vào thử xem!',
    ),
};

export const briefs = {
    trail: {
        title: t('Follow the paper', 'Lần theo giấy'),
        found: t(
            'Reword changes the papers. The little printer ran away with the order of the school.',
            'Máy Đổi Lời sửa giấy. Chiếc xe in nhỏ đã ngậm tờ đơn của trường chạy mất.',
        ),
        why: t(
            'Without the order the truck cannot leave. The printer drops sheets on its way.',
            'Không có đơn thì xe không đi được. Xe in vừa chạy vừa rải giấy.',
        ),
        steps: [
            t(
                'Bu knows three sentences of the order. One is at the top of the screen.',
                'Bu nhớ ba câu trong đơn. Câu đang cần nằm ở trên màn hình.',
            ),
            t(
                'At every fork lie two sheets. Which one says the same in other words?',
                'Mỗi ngã rẽ có hai tờ giấy. Tờ nào cùng ý, chỉ khác lời?',
            ),
            t(
                'The printer took that way. Walk through there.',
                'Xe in đã đi lối đó. Cứ đi qua lối ấy.',
            ),
        ],
    },
    chase: {
        title: t('After it!', 'Đuổi theo xe in!'),
        found: t(
            'All three sheets were right: there is the little printer!',
            'Ba tờ đều đúng: xe in ở ngay kia!',
        ),
        why: t(
            'It runs over the belts. The others see more than you do, and call.',
            'Nó chạy trên băng chuyền. Mọi người ở trên nhìn rõ hơn và sẽ gọi bảo bạn.',
        ),
        steps: [
            t(
                'A and D change the belt, Space jumps over boxes. Bu runs by itself.',
                'A và D để đổi băng, Space để nhảy qua thùng. Bu tự chạy.',
            ),
            t(
                'Belts with yellow arrows forward are fast, those against you are slow.',
                'Băng có mũi tên chạy tới thì nhanh, băng chạy ngược thì chậm.',
            ),
            t(
                'Listen to the call, and get to the right side in time.',
                'Nghe lời gọi, rồi chạy sang đúng chỗ cho kịp.',
            ),
        ],
    },
    talk: {
        title: t('Say it in other words', 'Nói lại bằng lời khác'),
        found: t(
            'The little printer is in a corner, but it does not let go of the order.',
            'Xe in đã vào góc cụt, nhưng nó không chịu nhả tờ đơn.',
        ),
        why: t(
            'It is sad. It gives the order only to somebody who understands it.',
            'Nó đang buồn. Nó chỉ đưa đơn cho ai hiểu nó.',
        ),
        steps: [
            t(
                'It tells you three things that make it sad.',
                'Nó kể ba điều làm nó buồn.',
            ),
            t(
                'Say each one again: the same idea, with other words.',
                'Nói lại từng điều: cùng ý, khác lời.',
            ),
        ],
    },
} satisfies Record<string, Brief>;

export const hitWhy =
    'Thùng chạy ngược lại phía Bu. Bấm Space để nhảy qua, hoặc đổi băng bằng A, D.';
export const nudges = {
    trail: say(
        'bu',
        'Who does it, and to what? That must stay the same.',
        'Ai làm, làm gì với cái gì? Mấy điều đó phải giữ nguyên.',
    ),
};
export const grammar = [
    {
        title: t('is being / are being + V3', 'đang được làm'),
        note: t(
            'The red gate is being closed! Boxes are being dropped.',
            'Chuyện đang diễn ra ngay lúc này: be + being + V3.',
        ),
    },
    {
        title: t('active and passive', 'chủ động và bị động'),
        note: t(
            'Nobody reads them. = They are never read.',
            'Cái bị làm lên đầu câu. Ai làm gì cho ai vẫn giữ nguyên.',
        ),
    },
    {
        title: t('has / have been + V3', 'đã được làm'),
        note: t(
            'The floor has just been washed. You have never been thanked.',
            'Just là vừa mới, never là chưa bao giờ: đứng trước been.',
        ),
    },
];
export const tip = t(
    'In the chase: A and D change the belt, Space jumps.',
    'Lúc rượt đuổi: A và D để đổi băng, Space để nhảy.',
);
