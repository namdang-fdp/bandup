/** Chapter 2, word for word from the script. */
import type { Line, Text } from '../../../../data/types';
import type { Ask, Pick, Slip } from '../../place/logic/ask';
import type { Car } from '../../place/map';

export const said = {
    same: {
        who: 'bu',
        en: 'Every day is the same. So every difference means something.',
        vi: 'Ngày nào cũng y hệt. Vậy chỗ nào khác là có ý nghĩa.',
    },
    caught: {
        who: 'quang',
        en: 'Have you shown me your ticket?',
        vi: 'Cháu đã cho chú xem vé chưa?',
    },
    suitcase: {
        who: 'an',
        en: 'Somebody has put that big suitcase away. Now I can get past!',
        vi: 'Có người cất cái va li to đó đi rồi. Giờ mình đi qua được!',
    },
    window: {
        who: 'an',
        en: 'My hat! Oh, good. The window is closed.',
        vi: 'Mũ của mình! Ồ, may quá. Cửa sổ đóng rồi.',
    },
    bread: {
        who: 'vy',
        en: "Who cut my bread? That's so kind!",
        vi: 'Ai cắt bánh mì cho chị thế? Tử tế quá!',
    },
    helps: {
        who: 'bu',
        en: 'Somebody remembers, and that person is helping everybody.',
        vi: 'Có người còn nhớ, và người đó đang giúp mọi người.',
    },
    since: {
        who: 'vy',
        en: "I've worked here since March. Mr. Quang has worked here for thirty years!",
        vi: 'Chị làm ở đây từ tháng Ba. Chú Quang thì làm ở đây ba mươi năm rồi!',
    },
    met: {
        who: 'khoa',
        en: 'Have we met before? I have a strange feeling.',
        vi: 'Mình gặp nhau chưa nhỉ? Mình có cảm giác lạ lắm.',
    },
    sea: {
        who: 'bu',
        en: "Here's the picture of the sea. And look at these lines!",
        vi: 'Bức ảnh biển đây rồi. Nhìn mấy vạch này này!',
    },
    lines: {
        who: 'bu',
        en: 'Somebody has counted the days. Thirty-one!',
        vi: 'Có người đã đếm từng ngày. Ba mươi mốt!',
    },
    list: {
        who: 'bu',
        en: "That's on her list.",
        vi: 'Cái đó có trong giấy rồi.',
    },
    change: {
        who: 'bu',
        en: 'What has changed? I need to say it right.',
        vi: 'Cái gì đã đổi? Phải nói cho đúng.',
    },
    minutes: {
        who: 'quang',
        en: 'All right. You have two minutes.',
        vi: 'Được rồi. Cho cháu hai phút.',
    },
} as const satisfies Record<string, Line>;

/** Where he goes next. To understand it is the game. */
export const rounds = [
    {
        to: 2,
        line: {
            who: 'quang',
            en: "I've just left carriage one. Has anybody got on in carriage two?",
            vi: 'Mình vừa rời toa một. Có ai mới lên ở toa hai không?',
        },
    },
    {
        to: 3,
        line: {
            who: 'quang',
            en: "I've checked carriage two. Now the dining car.",
            vi: 'Xong toa hai rồi. Giờ tới toa ăn.',
        },
    },
    {
        to: 4,
        line: {
            who: 'quang',
            en: "I haven't checked the kitchen yet.",
            vi: 'Mình chưa soát nhà bếp.',
        },
    },
    {
        to: 1,
        line: {
            who: 'quang',
            en: "I've already been to the kitchen. Back to the first carriage!",
            vi: 'Mình đã qua bếp rồi. Về lại toa đầu!',
        },
    },
] as const satisfies readonly { to: Car; line: Line }[];

export type Change = 'suitcase' | 'window' | 'bread' | 'picture';
export const CHANGES = ['suitcase', 'window', 'picture', 'bread'] as const;

const again = (note: Text): Slip => ({ line: said.change, note });
const wrong = (
    pieces: readonly (readonly string[])[],
    en: string,
    vi: string,
): Slip => ({ pieces, line: said.change, note: { en, vi } });
const ORDER = {
    en: 'Who did it comes first: somebody + has + the past participle + the thing.',
    vi: 'Ai làm đứng trước: somebody + has + V3 + món đồ.',
};
const HAVE = [
    '“Somebody” is one person, so it is “has”.',
    '“Somebody” tính là một người, nên đi với “has”, không phải “have”.',
] as const;
const ING = [
    'After “has” comes the past participle, not -ing.',
    'Sau “has” là V3, không phải V-ing.',
] as const;

/** What has changed since the last time around. */
export const asks: Record<Change | 'ticket' | 'vy', Ask> = {
    suitcase: {
        id: 'suitcase',
        item: { en: 'The blue suitcase', vi: 'Va li xanh' },
        why: {
            en: 'It stood in the aisle, and now it is on the rack. Say what has happened.',
            vi: 'Vòng trước nó nằm giữa lối, giờ ở trên giá. Nói xem chuyện gì đã xảy ra.',
        },
        meaning: 'Có người đã chuyển cái va li.',
        end: '.',
        pieces: ['moved', 'somebody', 'have', 'the suitcase', 'has', 'moving'],
        answer: ['somebody', 'has', 'moved', 'the suitcase'],
        also: [['the suitcase', 'has', 'moved']],
        replies: [],
        because: {
            en: 'It is done, and you can still see it: the suitcase is up there. So: has moved.',
            vi: 'Việc đã xong mà giờ vẫn thấy kết quả: va li đang ở trên giá. Nên dùng “has moved”.',
        },
        slips: [
            wrong(
                [
                    ['somebody', 'have', 'moved', 'the suitcase'],
                    ['the suitcase', 'have', 'moved'],
                ],
                ...HAVE,
            ),
            wrong(
                [
                    ['somebody', 'has', 'moving', 'the suitcase'],
                    ['the suitcase', 'has', 'moving'],
                ],
                ...ING,
            ),
            again(ORDER),
        ],
        page: 0,
    },
    window: {
        id: 'window',
        item: { en: 'The window next to An', vi: 'Cửa sổ cạnh An' },
        why: {
            en: 'It was open, and now it is shut. Say what has happened.',
            vi: 'Vòng trước nó mở, giờ nó đóng. Nói xem chuyện gì đã xảy ra.',
        },
        meaning: 'Có người đã đóng cửa sổ.',
        end: '.',
        pieces: ['closing', 'has', 'the window', 'closed', 'somebody', 'have'],
        answer: ['somebody', 'has', 'closed', 'the window'],
        also: [['the window', 'has', 'closed']],
        replies: [],
        because: {
            en: 'The window is still shut now, so: has closed.',
            vi: 'Bây giờ cửa vẫn đang đóng, nên dùng “has closed”.',
        },
        slips: [
            wrong(
                [
                    ['somebody', 'have', 'closed', 'the window'],
                    ['the window', 'have', 'closed'],
                ],
                ...HAVE,
            ),
            wrong(
                [
                    ['somebody', 'has', 'closing', 'the window'],
                    ['the window', 'has', 'closing'],
                ],
                ...ING,
            ),
            again(ORDER),
        ],
        page: 0,
    },
    bread: {
        id: 'bread',
        item: { en: 'The bread', vi: 'Bánh mì' },
        why: {
            en: 'Ms. Vy has not cut it, and here it lies in slices. Say what has happened.',
            vi: 'Chị Vy chưa cắt, vậy mà bánh đã thành lát. Nói xem chuyện gì đã xảy ra.',
        },
        meaning: 'Có người đã cắt bánh mì rồi.',
        end: '.',
        pieces: ['already', 'the bread', 'cut', 'has', 'yet', 'somebody'],
        answer: ['somebody', 'has', 'already', 'cut', 'the bread'],
        also: [
            ['somebody', 'has', 'cut', 'the bread', 'already'],
            ['somebody', 'has', 'cut', 'the bread'],
        ],
        replies: [],
        because: {
            en: '“Already” means sooner than you thought. “Cut” stays “cut” in all its forms.',
            vi: 'Việc đã xong, sớm hơn Bu tưởng: “already” là “rồi”. Động từ “cut” ở V3 vẫn là “cut”.',
        },
        slips: [
            wrong(
                [
                    ['somebody', 'has', 'cut', 'the bread', 'yet'],
                    ['somebody', 'has', 'yet', 'cut', 'the bread'],
                ],
                '“Yet” is for what has not happened. This has: already.',
                '“yet” dùng khi chuyện chưa xảy ra. Ở đây bánh đã cắt rồi, nên là “already”.',
            ),
            again({
                en: 'Somebody + has + already + cut + the bread.',
                vi: 'Ai làm đứng trước, rồi tới “has”. “already” đứng giữa “has” và V3, hoặc ở cuối câu.',
            }),
        ],
        page: 1,
    },
    picture: {
        id: 'picture',
        item: { en: 'An empty place on the wall', vi: 'Ô trống trên tường' },
        why: {
            en: 'The picture of the sea hung here. Say what has happened.',
            vi: 'Vòng trước chỗ này treo ảnh biển. Nói xem chuyện gì đã xảy ra.',
        },
        meaning: 'Có người đã lấy bức ảnh biển.',
        end: '.',
        pieces: [
            'taken',
            'the picture of the sea',
            'somebody',
            'have',
            'taking',
            'has',
        ],
        answer: ['somebody', 'has', 'taken', 'the picture of the sea'],
        replies: [],
        because: {
            en: 'It is still gone, so: has taken. Take, took, taken.',
            vi: 'Giờ ảnh vẫn chưa về chỗ, nên dùng “has taken”. V3 của “take” là “taken”.',
        },
        slips: [
            wrong(
                [['somebody', 'have', 'taken', 'the picture of the sea']],
                ...HAVE,
            ),
            wrong(
                [['somebody', 'has', 'taking', 'the picture of the sea']],
                ...ING,
            ),
            wrong(
                [['the picture of the sea', 'has', 'taken']],
                'A picture takes nothing. Say who did it: somebody.',
                'Bức ảnh không tự lấy được gì. Phải có người làm: “Somebody has taken…”.',
            ),
            again(ORDER),
        ],
        page: 0,
    },
    ticket: {
        id: 'ticket',
        item: { en: 'To Mr. Quang', vi: 'Trả lời chú Quang' },
        why: {
            en: 'You only have a piece of a ticket. Say that you are still looking for yours.',
            vi: 'Bu chỉ có một mảnh vé. Nói là tới giờ vẫn chưa tìm thấy vé.',
        },
        meaning: 'Cháu chưa tìm thấy vé.',
        end: '.',
        pieces: [
            'find',
            'yet',
            "haven't",
            'my ticket',
            'already',
            'I',
            'found',
        ],
        answer: ['I', "haven't", 'found', 'my ticket', 'yet'],
        also: [
            ['I', "haven't", 'yet', 'found', 'my ticket'],
            ['I', "haven't", 'found', 'my ticket'],
        ],
        replies: [said.minutes],
        because: {
            en: 'Until now it has not happened: haven’t found, and “yet” at the end.',
            vi: 'Tới giờ vẫn chưa xảy ra: “haven’t” + V3 “found”, và “yet” ở cuối câu.',
        },
        slips: [
            {
                pieces: [
                    ['I', "haven't", 'find', 'my ticket', 'yet'],
                    ['I', "haven't", 'yet', 'find', 'my ticket'],
                    ['I', "haven't", 'find', 'my ticket'],
                ],
                line: {
                    who: 'quang',
                    en: "You have a ticket, or you don't. Which is it?",
                    vi: 'Có vé hay không có vé. Là thế nào đây?',
                },
                note: {
                    en: 'After “haven’t” comes the past participle: found.',
                    vi: 'Sau “haven’t” là V3. V3 của “find” là “found”.',
                },
            },
            {
                pieces: [
                    ['I', "haven't", 'found', 'my ticket', 'already'],
                    ['I', "haven't", 'already', 'found', 'my ticket'],
                ],
                line: {
                    who: 'quang',
                    en: "You have a ticket, or you don't. Which is it?",
                    vi: 'Có vé hay không có vé. Là thế nào đây?',
                },
                note: {
                    en: '“Already” is for what is done. Not done: yet.',
                    vi: '“already” là “rồi”. Chuyện chưa xảy ra thì dùng “yet” ở cuối câu.',
                },
            },
            {
                line: {
                    who: 'quang',
                    en: "You have a ticket, or you don't. Which is it?",
                    vi: 'Có vé hay không có vé. Là thế nào đây?',
                },
                note: {
                    en: 'I + haven’t + found + my ticket + yet.',
                    vi: 'Thứ tự: I + haven’t + V3 + my ticket, rồi “yet” ở cuối.',
                },
            },
        ],
        page: 1,
    },
    vy: {
        id: 'vy',
        item: { en: 'To Ms. Vy', vi: 'Hỏi chị Vy' },
        why: {
            en: 'Ask for how many months or years she has had this work.',
            vi: 'Hỏi xem chị làm ở đây bao lâu rồi.',
        },
        meaning: 'Chị làm ở đây bao lâu rồi?',
        pieces: ['here', 'do', 'how long', 'worked', 'you', 'have', 'work'],
        answer: ['how long', 'have', 'you', 'worked', 'here'],
        replies: [said.since],
        because: {
            en: 'She started in the past and still works here: have you worked.',
            vi: 'Chị bắt đầu từ trước và giờ vẫn còn làm, nên hỏi “have you worked”.',
        },
        slips: [
            {
                pieces: [['how long', 'do', 'you', 'work', 'here']],
                line: {
                    who: 'vy',
                    en: 'Today? Until six.',
                    vi: 'Hôm nay á? Tới sáu giờ.',
                },
                note: {
                    en: '“Do you work” asks about her working day. You want to know since when.',
                    vi: '“How long do you work” nghe như hỏi một ngày làm mấy tiếng. Hỏi từ trước tới giờ thì dùng “have you worked”.',
                },
            },
            {
                line: {
                    who: 'vy',
                    en: 'Sorry? The soup is loud.',
                    vi: 'Gì cơ? Súp sôi to quá.',
                },
                note: {
                    en: 'How long + have + you + worked + here.',
                    vi: 'Mở đầu bằng “how long”, rồi have + you + V3.',
                },
            },
        ],
        page: 2,
    },
};

/** What Khoa wants to hear when you pass. */
export const meeting: Pick = {
    id: 'met',
    asked: { en: 'To Khoa', vi: 'Trả lời Khoa' },
    why: {
        en: 'You have met him in every round. Give a short answer.',
        vi: 'Vòng nào Bu cũng gặp Khoa. Trả lời ngắn gọn là gặp rồi.',
    },
    options: [
        {
            en: 'Yes, we have.',
            vi: 'Gặp rồi.',
            right: true,
            note: {
                en: 'He asks with “have”, so you answer with “have”.',
                vi: 'Khoa hỏi “Have we…?” thì đáp “Yes, we have.”',
            },
            replies: [
                {
                    who: 'bu',
                    en: "You just don't remember.",
                    vi: 'Chỉ là anh không nhớ thôi.',
                },
            ],
        },
        {
            en: 'Yes, we are.',
            vi: '',
            note: {
                en: 'The question starts with “have”, so the answer needs it too.',
                vi: 'Câu hỏi mở đầu bằng “Have” thì câu đáp cũng dùng “have”, không dùng “are”.',
            },
            replies: [
                {
                    who: 'khoa',
                    en: 'So... is that a yes?',
                    vi: 'Vậy... là rồi hả?',
                },
            ],
        },
        {
            en: 'Yes, we met before never.',
            vi: '',
            note: {
                en: '“Yes” and “never” do not go together. Keep it short: yes, we have.',
                vi: '“Yes” và “never” ngược nghĩa nhau. Chỉ cần đáp ngắn với “have”.',
            },
            replies: [
                {
                    who: 'khoa',
                    en: 'So... is that a yes?',
                    vi: 'Vậy... là rồi hả?',
                },
            ],
        },
    ],
};

/** On the wall of the kitchen. */
export const list = {
    title: { en: 'The list of Ms. Vy', vi: 'Giấy của chị Vy' },
    en: [
        "5:05. I've made the soup.",
        "I've already put the cups on the tables.",
        "I haven't washed the big spoon yet.",
        "I haven't cut the bread yet!",
    ],
    vi: [
        '5:05. Đã nấu súp.',
        'Đã để cốc lên bàn.',
        'Chưa rửa cái thìa to.',
        'Chưa cắt bánh mì!',
    ],
} as const;

/** Things that are as they always were. */
export type Same = 'soup' | 'cups' | 'spoon' | 'seats' | 'glass' | 'flowers';
export const same: Record<Same, { word: Text; note: Text }> = {
    soup: {
        word: { en: 'The soup', vi: 'Nồi súp' },
        note: {
            en: '“I’ve made the soup.” The soup is made, just as she writes.',
            vi: '“I’ve made the soup”: đã nấu súp. Súp có rồi, đúng như giấy.',
        },
    },
    cups: {
        word: { en: 'The shelf for the cups', vi: 'Kệ cốc' },
        note: {
            en: '“I’ve already put the cups on the tables.” The shelf is empty, just as she writes.',
            vi: '“I’ve already put the cups on the tables”: đã để cốc lên bàn. Kệ trống, đúng như giấy.',
        },
    },
    spoon: {
        word: { en: 'The big spoon', vi: 'Cái thìa to' },
        note: {
            en: '“I haven’t washed the big spoon yet.” It is still dirty, just as she writes.',
            vi: '“I haven’t washed the big spoon yet”: chưa rửa thìa. Thìa vẫn bẩn, đúng như giấy.',
        },
    },
    seats: {
        word: { en: 'The seat', vi: 'Ghế' },
        note: {
            en: 'The seat is the same as in the photo.',
            vi: 'Ghế y như trong ảnh. Giữ Q để so chỗ khác.',
        },
    },
    glass: {
        word: { en: 'The hourglass', vi: 'Đồng hồ cát' },
        note: {
            en: 'The hourglass stands there as always.',
            vi: 'Đồng hồ cát vẫn đứng đó như mọi vòng. Giữ Q để so chỗ khác.',
        },
    },
    flowers: {
        word: { en: 'The table', vi: 'Bàn số một' },
        note: {
            en: 'The table is the same as in the photo.',
            vi: 'Bàn y như trong ảnh. Giữ Q để so chỗ khác.',
        },
    },
};
export const words = {
    look: { en: 'What is different?', vi: 'Xem chỗ này' },
    read: { en: 'Read the list', vi: 'Đọc tờ giấy' },
    hide: { en: 'Hide', vi: 'Nấp' },
    out: { en: 'Come out', vi: 'Ra ngoài' },
    talk: { en: 'Talk to Ms. Vy', vi: 'Nói chuyện với chị Vy' },
    open: { en: 'Open the locker', vi: 'Mở tủ' },
} satisfies Record<string, Text>;

export const quest: Text = {
    en: 'Who else remembers?',
    vi: 'Còn ai nhớ các vòng trước nữa?',
};
export const goals = {
    compare: {
        en: 'In carriage two, hold Q: the photo of the last round',
        vi: 'Sang toa hai rồi giữ Q để xem ảnh vòng trước',
    },
    first: {
        en: 'Something is different. Go there and press E',
        vi: 'Có chỗ khác rồi. Tới gần và bấm E',
    },
    vy: {
        en: 'Ask Ms. Vy how long she has worked here',
        vi: 'Hỏi chị Vy làm ở đây bao lâu rồi',
    },
    locker: {
        en: 'Open the old locker in the luggage car',
        vi: 'Mở cái tủ cũ ở toa hành lý',
    },
} satisfies Record<string, Text>;
export const searching = (n: number): Text => ({
    en: `Find what has changed · ${n}/4. Mr. Quang must not see you!`,
    vi: `Tìm chỗ đã khác · ${n}/4. Đừng để chú Quang bắt gặp!`,
});

/** What Bu makes of it: why the next thing helps. */
export const thoughts = {
    start: {
        en: 'In the last round I took photos of the whole train. If somebody else remembers too, that person does something different now.',
        vi: 'Vòng trước Bu đã chụp khắp tàu. Nếu còn ai cũng nhớ, người đó sẽ làm khác đi. Bu đem ảnh ra so nhé.',
    },
    first: {
        en: 'In the photo the blue suitcase stands in the aisle. And now it is up on the rack!',
        vi: 'Trong ảnh va li xanh nằm giữa lối. Còn bây giờ nó ở trên giá!',
    },
    hide: {
        en: 'Mr. Quang checks tickets, and I have only a piece of one! He says where he goes next. Hide in the cart, or be in another carriage.',
        vi: 'Chú Quang đi soát vé, mà Bu chỉ có một mảnh vé! Chú luôn nói mình sắp đi đâu. Nấp vào xe đẩy, hoặc sang toa khác.',
    },
    suitcase: {
        en: 'An cannot trip over the suitcase any more. Whoever did this knew it. What else is different?',
        vi: 'Người làm việc này biết va li sẽ cản lối An. Còn chỗ nào khác nữa?',
    },
    window: {
        en: "In the last round the wind took An's hat. Somebody has shut the window in time.",
        vi: 'Vòng trước gió thổi bay mũ của An. Lần này có người đóng cửa kịp.',
    },
    picture: {
        en: 'This helps nobody. Somebody wanted the picture of the sea. Why?',
        vi: 'Việc này chẳng giúp ai cả. Có người muốn giữ bức ảnh biển. Vì sao nhỉ?',
    },
    bread: {
        en: 'Somebody knew that Ms. Vy would have no time for it.',
        vi: 'Có người biết trước là chị Vy sẽ không kịp cắt bánh.',
    },
    noList: {
        en: 'Bread in slices. Is that strange? I read the list of Ms. Vy first.',
        vi: 'Bánh mì cắt lát, có gì lạ không nhỉ? Đọc giấy của chị Vy trước đã.',
    },
    kitchen: {
        en: 'I have no photo of the kitchen. But Ms. Vy writes down what she has done.',
        vi: 'Bu chưa chụp nhà bếp. Nhưng chị Vy có tờ giấy ghi việc nào đã làm, việc nào chưa.',
    },
    compareList: {
        en: 'One thing in this kitchen does not fit the list. Which one?',
        vi: 'Trong bếp có đúng một món không khớp với tờ giấy. Món nào nhỉ?',
    },
    all: {
        en: 'Mr. Quang is back in his room. Whoever helps knows this train well. How long has everybody worked here? I start with Ms. Vy.',
        vi: 'Chú Quang về buồng rồi. Người giúp mọi người phải rành con tàu lắm. Ai làm ở đây lâu thế nhỉ? Hỏi chị Vy trước.',
    },
    locker: {
        en: 'Thirty years is a long time! And the picture of the sea is still missing. There is an old locker in the last carriage.',
        vi: 'Tận ba mươi năm! Mà ảnh biển vẫn chưa thấy đâu. Toa cuối có một cái tủ cũ, Bu tới đó tìm.',
    },
    brought: {
        en: 'That was the third time, so he took me to the first carriage. What I have found stays.',
        vi: 'Bị gọi lần thứ ba nên chú dắt Bu về toa đầu. Những chỗ đã tìm ra vẫn còn nguyên.',
    },
    free: {
        en: 'He does not look at me for a while. Quick!',
        vi: 'Chú để yên cho Bu một lúc. Tranh thủ đi tìm tiếp!',
    },
} satisfies Record<string, Text>;

export const grammar: readonly { title: Text; note: Text }[] = [
    {
        title: {
            en: 'It has happened, and you can see it',
            vi: 'Đã xảy ra và giờ còn thấy',
        },
        note: {
            en: 'Have or has + past participle: it is done, and the result is here now. Somebody has closed the window: it is still shut. With he, she, it and somebody: has.',
            vi: 'have/has + V3: việc đã xong mà bây giờ còn thấy kết quả. “Somebody has closed the window.” (Cửa vẫn đang đóng.) He, she, it, somebody đi với “has”.',
        },
    },
    {
        title: { en: 'Already, yet', vi: 'Rồi, chưa' },
        note: {
            en: '“Already” is for what is done, often sooner than you thought: I’ve already put the cups on the tables. “Yet” is for what is not done, at the end: I haven’t cut the bread yet.',
            vi: '“already” là “rồi”: “I’ve already put the cups on the tables.” “yet” là “chưa”, ở cuối câu phủ định: “I haven’t cut the bread yet.”',
        },
    },
    {
        title: { en: 'Until now: for, since', vi: 'Kéo dài tới giờ' },
        note: {
            en: 'It began in the past and still goes on: How long have you worked here? For + how long: for thirty years. Since + when it began: since March.',
            vi: 'Bắt đầu từ trước và giờ vẫn còn: “How long have you worked here?” for + khoảng thời gian: “for thirty years”. since + mốc bắt đầu: “since March”.',
        },
    },
];
export const tip: Text = {
    en: 'Hold Q to see the photo of the last round. Mr. Quang always says where he goes next. In a cart, behind a curtain or under a table he does not see you.',
    vi: 'Giữ Q để xem ảnh vòng trước. Trước khi sang toa khác, chú Quang luôn nói mình sắp đi đâu. Nấp trong xe đẩy, sau rèm hay gầm bàn thì chú không thấy.',
};
