/** Everything that is said in chapter 2, word for word after the script. */
import type { Line, Text } from '../../../../data/types';
import type { Ask, Choice } from '../../place/asks';
import type { Heard } from '../../place/desk';

const line = (
    who: Line['who'],
    en: string,
    vi: string,
    pose?: Line['pose'],
): Line => ({ who, en, vi, pose });

export const SIGN = {
    en: 'Patients are sleeping. You must be quiet. You may talk softly.',
    vi: 'Bệnh nhân đang ngủ. Phải giữ yên lặng. Được nói khẽ.',
};
export const sign: Choice = {
    id: 'sign',
    ask: {
        en: `The sign: “${SIGN.en}” What is allowed in here?`,
        vi: `Biển ghi: “${SIGN.en}” Trong này được làm gì?`,
    },
    so: {
        en: 'Bu is about to go in and must not wake anybody.',
        vi: 'Bu sắp vào trong, phải biết điều này để không làm ai thức giấc.',
    },
    options: [
        {
            text: { en: 'Run', vi: 'Chạy' },
            why: {
                en: '“You must be quiet”: you have to keep quiet, and who runs is loud.',
                vi: '“You must be quiet” là phải giữ yên lặng. Chạy thì ồn lắm.',
            },
        },
        {
            text: { en: 'Talk in a low voice', vi: 'Nói khẽ' },
            right: true,
            why: {
                en: '“may” allows: you may talk softly. Patients are asleep.',
                vi: '“may” là được phép: “You may talk softly”, được nói khẽ. Bệnh nhân đang ngủ mà.',
            },
        },
        {
            text: { en: 'Ring the bell', vi: 'Bấm chuông' },
            why: {
                en: 'A bell would wake the patients. The sign says “must be quiet”.',
                vi: 'Chuông reo là bệnh nhân thức hết. Biển ghi “must be quiet”.',
            },
        },
    ],
};

export type Patient = 'hanh' | 'bao' | 'yen';
/** What hurts. Only to be heard, until Bu has brought the right thing. */
export const complaints = {
    hanh: {
        id: 'hanh',
        who: 'hanh',
        by: { en: 'Hanh whispers', vi: 'Hạnh thì thầm' },
        en: "I hurt my ankle yesterday, and I couldn't walk at all. It's a little better today, but I have a race tomorrow!",
        vi: 'Hôm qua mình đau cổ chân, không đi được chút nào. Hôm nay đỡ một chút, nhưng mai mình có cuộc đua!',
        cover: 'ankle',
        pose: 'worried',
    },
    bao: {
        id: 'bao',
        who: 'bao',
        by: { en: 'Bao whispers', vi: 'Bảo thì thầm' },
        en: 'I have a headache. I played games until three in the morning, and now the light hurts my eyes.',
        vi: 'Mình đau đầu. Mình chơi game tới ba giờ sáng, giờ ánh đèn làm mình chói mắt.',
        cover: 'light',
        pose: 'sleepy',
    },
    yen: {
        id: 'yen',
        who: 'yen',
        by: { en: 'Ms. Yen whispers', vi: 'Cô Yến thì thào' },
        en: "My throat hurts, and I can't speak loudly. I have to talk every morning at six.",
        vi: 'Cổ họng cô đau, cô không nói to được. Mà sáng nào sáu giờ cô cũng phải nói.',
        cover: 'throat',
        pose: 'tired',
    },
} as const satisfies Record<Patient, Heard>;

export type ThingId =
    | 'ankle'
    | 'sling'
    | 'plaster'
    | 'radio'
    | 'curtain'
    | 'door'
    | 'tea'
    | 'ice'
    | 'cream';
type Thing = { id: ThingId; text: Text; right?: boolean; why: Text };
/** Three things for each: one helps. */
export const things: Record<Patient, readonly Thing[]> = {
    hanh: [
        {
            id: 'sling',
            text: { en: 'A sling for the arm', vi: 'Băng đeo tay' },
            why: {
                en: 'That is for an arm. Listen again (R): what did Hanh hurt yesterday?',
                vi: 'Cái này để đeo tay. Nghe lại (R): hôm qua Hạnh đau chỗ nào?',
            },
        },
        {
            id: 'ankle',
            text: { en: 'A bandage for the ankle', vi: 'Băng cổ chân' },
            right: true,
            why: {
                en: '“I hurt my ankle”: the ankle is where foot and leg meet.',
                vi: '“I hurt my ankle”: “ankle” là cổ chân, nên Bu lấy băng cổ chân.',
            },
        },
        {
            id: 'plaster',
            text: { en: 'A cool cloth for the head', vi: 'Khăn lạnh đắp trán' },
            why: {
                en: 'That is for a headache. Hanh could not walk: where does it hurt?',
                vi: 'Cái này cho người đau đầu. Hạnh thì không đi được: vậy đau ở đâu?',
            },
        },
    ],
    bao: [
        {
            id: 'radio',
            text: { en: 'Turn on some music', vi: 'Bật nhạc' },
            why: {
                en: 'With a headache? Listen again (R): what hurts his eyes?',
                vi: 'Đau đầu mà nghe nhạc thì mệt thêm. Nghe lại (R): cái gì làm Bảo chói mắt?',
            },
        },
        {
            id: 'curtain',
            text: { en: 'Close the curtain', vi: 'Kéo rèm lại' },
            right: true,
            why: {
                en: '“the light hurts my eyes”: with the curtain closed it is dark.',
                vi: '“the light hurts my eyes” là ánh sáng làm chói mắt. Kéo rèm lại là hết chói.',
            },
        },
        {
            id: 'door',
            text: { en: 'Open the back door', vi: 'Mở cửa sau' },
            why: {
                en: 'Then it gets even brighter in here. What hurts his eyes?',
                vi: 'Mở cửa ra thì càng sáng hơn. Cái gì làm Bảo chói mắt nhỉ?',
            },
        },
    ],
    yen: [
        {
            id: 'ice',
            text: { en: 'Water with ice', vi: 'Nước đá' },
            why: {
                en: 'Ice makes it worse. Listen again (R): where does it hurt?',
                vi: 'Nước đá làm đau thêm. Nghe lại (R): cô Yến đau ở đâu?',
            },
        },
        {
            id: 'tea',
            text: { en: 'A cup of warm tea', vi: 'Cốc trà ấm' },
            right: true,
            why: {
                en: '“My throat hurts”: warm tea is good for a throat.',
                vi: '“My throat hurts”: “throat” là cổ họng. Cổ họng đau thì uống trà ấm.',
            },
        },
        {
            id: 'cream',
            text: { en: 'Ice cream', vi: 'Kem' },
            why: {
                en: 'Much too cold for her. She cannot speak loudly: what hurts?',
                vi: 'Lạnh quá, không hợp đâu. Cô không nói to được: vậy đau ở đâu?',
            },
        },
    ],
};

const two = (who: Line['who']): Line =>
    line(who, 'Should two what?', 'Nên hai cái gì cơ?', 'tired');
const softly = (who: Line['who']): Line =>
    line(
        who,
        'Hm? Say it again, softly.',
        'Hả? Nói lại đi, khẽ thôi.',
        'tired',
    );
const noTo: Text = {
    en: 'After “should” comes the bare verb, without “to”.',
    vi: 'Sau “should” là động từ nguyên mẫu, không có “to”. Người nghe tưởng là “two”!',
};
const advice: Text = {
    en: "Who, then “should” or “shouldn't”, then the verb, then the rest.",
    vi: "Thứ tự: ai, rồi “should” hoặc “shouldn't”, rồi động từ, cuối cùng là phần còn lại.",
};
export const asks = {
    rest: {
        id: 'rest',
        item: { en: 'To Hanh', vi: 'Khuyên Hạnh' },
        why: {
            en: 'The bandage is on, and she wants to run already. Tell her to give the ankle a rest.',
            vi: 'Băng xong là Hạnh đòi chạy ngay. Khuyên bạn ấy cho cổ chân nghỉ.',
        },
        meaning: 'Bạn nên cho cổ chân nghỉ.',
        end: '.',
        pieces: ['rest', "shouldn't", 'you', 'your ankle', 'should', 'to rest'],
        answer: ['you', 'should', 'rest', 'your ankle'],
        page: 0,
        reply: line(
            'hanh',
            "All right, I'll rest. But I'm really worried about the race.",
            'Được rồi, mình sẽ nghỉ. Nhưng mình lo cho cuộc đua lắm.',
            'worried',
        ),
        right: {
            en: '“should” gives advice: a good idea, not an order.',
            vi: '“should” là lời khuyên: nên làm, chứ không bắt buộc như “must”.',
        },
        wrong: [
            {
                is: ["you shouldn't rest your ankle"],
                line: line(
                    'hanh',
                    "Great! I'm going for a run!",
                    'Tuyệt! Mình chạy đây!',
                    'proud',
                ),
                why: {
                    en: "“shouldn't” says the opposite: she thinks rest is bad for her.",
                    vi: "“shouldn't” là không nên. Hạnh hiểu ngược lại: không nên nghỉ, vậy thì chạy!",
                },
            },
            { piece: 'to rest', line: two('hanh'), why: noTo },
            {
                is: ['you should rest'],
                free: true,
                line: line('hanh', 'Rest what?', 'Cho cái gì nghỉ?', 'worried'),
                why: {
                    en: 'Good so far. Say what needs the rest.',
                    vi: 'Câu đúng rồi, nhưng thiếu: cho cái gì nghỉ?',
                },
            },
            { line: softly('hanh'), why: advice },
        ],
    },
    late: {
        id: 'late',
        item: { en: 'To Bao', vi: 'Khuyên Bảo' },
        why: {
            en: 'He played until three in the morning. Tell him that this is not a good idea.',
            vi: 'Bảo chơi game tới ba giờ sáng nên mới đau đầu. Khuyên bạn đừng chơi khuya như vậy.',
        },
        meaning: 'Bạn không nên chơi game khuya thế.',
        end: '.',
        pieces: [
            'so late',
            'playing games',
            'should',
            "shouldn't",
            'you',
            'play games',
        ],
        answer: ['you', "shouldn't", 'play games', 'so late'],
        page: 0,
        reply: line(
            'bao',
            "You're right. I should go to bed earlier.",
            'Đúng rồi. Mình nên đi ngủ sớm hơn.',
            'sleepy',
        ),
        right: {
            en: "“shouldn't” and then the bare verb: it is better not to do this.",
            vi: "“shouldn't” là không nên, và sau nó là động từ nguyên mẫu “play”.",
        },
        wrong: [
            {
                is: ['you should play games so late'],
                line: line(
                    'bao',
                    "You're my favourite doctor.",
                    'Bạn là bác sĩ mình thích nhất.',
                    'happy',
                ),
                why: {
                    en: '“should” tells him to go on. You want to say that it is not good.',
                    vi: '“should” là nên, nên Bảo lôi máy ra chơi tiếp. Muốn khuyên đừng thì nói khác.',
                },
            },
            {
                is: ["you shouldn't play games"],
                free: true,
                line: line(
                    'bao',
                    'Never? Not even in the afternoon?',
                    'Không bao giờ á? Buổi chiều cũng không?',
                    'panic',
                ),
                why: {
                    en: 'Good so far, but games are fine. Only the hour is wrong: add it.',
                    vi: 'Câu đúng, nhưng chơi game thì được mà. Chỉ tại khuya quá: thêm ý đó vào.',
                },
            },
            {
                piece: 'playing games',
                line: softly('bao'),
                why: {
                    en: "After “shouldn't” the verb has no “-ing”.",
                    vi: "Sau “shouldn't” là động từ nguyên mẫu, không có “-ing”.",
                },
            },
            { line: softly('bao'), why: advice },
        ],
    },
    warm: {
        id: 'warm',
        item: { en: 'To Ms. Yen', vi: 'Khuyên cô Yến' },
        why: {
            en: 'Her throat hurts, and the tea is ready. Tell her what is good for it.',
            vi: 'Cổ họng cô đau, mà trà ấm đã sẵn. Khuyên cô uống gì đó ấm.',
        },
        meaning: 'Cô nên uống gì đó ấm.',
        end: '.',
        pieces: ['drink', 'to drink', 'something', 'should', 'warm', 'you'],
        answer: ['you', 'should', 'drink', 'something', 'warm'],
        page: 1,
        reply: line(
            'yen',
            'Thank you. Nobody ever listens to my advice.',
            'Cảm ơn cháu. Chẳng ai nghe lời khuyên của cô cả.',
            'tired',
        ),
        right: {
            en: 'With “something” the adjective comes after it: something warm.',
            vi: 'Với “something” thì tính từ đứng sau: “something warm”.',
        },
        wrong: [
            {
                is: ['you should drink warm something'],
                line: line(
                    'yen',
                    'Warm... something? What is it?',
                    'Ấm... gì đó? Là cái gì vậy?',
                    'surprised',
                ),
                why: {
                    en: '“something” comes first, then “warm”.',
                    vi: '“something” đứng trước, rồi mới tới “warm”.',
                },
            },
            { piece: 'to drink', line: two('yen'), why: noTo },
            {
                is: ['you should drink something', 'you should drink'],
                free: true,
                line: line(
                    'yen',
                    'Something cold?',
                    'Cái gì lạnh à?',
                    'surprised',
                ),
                why: {
                    en: 'Good so far. Say what kind: it must not be cold.',
                    vi: 'Câu đúng rồi, nhưng thiếu: uống gì mới tốt cho cổ họng?',
                },
            },
            { line: softly('yen'), why: advice },
        ],
    },
    blanket: {
        id: 'blanket',
        item: { en: 'To Ms. Yen', vi: 'Xin cô Yến' },
        why: {
            en: 'Some boards squeak. This blanket could cover them. Ask whether you may have it.',
            vi: 'Có mấy tấm ván kêu cọt kẹt. Xin cô cái chăn này để phủ lên.',
        },
        meaning: 'Cháu lấy cái chăn này được không ạ?',
        pieces: ['do', 'this blanket', 'I', 'to take', 'may', 'take'],
        answer: ['may', 'I', 'take', 'this blanket'],
        page: 2,
        reply: line(
            'yen',
            'Of course. Take it.',
            'Tất nhiên rồi. Cháu lấy đi.',
            'calm',
        ),
        right: {
            en: '“May I…?” asks for permission politely.',
            vi: '“May I…?” là xin phép một cách lịch sự, rồi tới động từ nguyên mẫu.',
        },
        wrong: [
            {
                is: ['may I take'],
                free: true,
                line: line('yen', 'Take what?', 'Lấy cái gì?', 'surprised'),
                why: {
                    en: 'Good so far. Say what you would like to have.',
                    vi: 'Câu đúng rồi, nhưng thiếu: lấy cái gì?',
                },
            },
            {
                piece: 'to take',
                line: line(
                    'yen',
                    'Are you asking me?',
                    'Cháu đang xin cô à?',
                    'surprised',
                ),
                why: {
                    en: 'After “May I” there is no “to”: take.',
                    vi: 'Sau “May I” không có “to”: chỉ là “take”.',
                },
            },
            {
                piece: 'do',
                line: line(
                    'yen',
                    'Are you asking me?',
                    'Cháu đang xin cô à?',
                    'surprised',
                ),
                why: {
                    en: '“Do I take…?” does not ask for permission. “May I…?” does.',
                    vi: '“Do I take…?” không phải là xin phép. Muốn xin thì nói “May I…?”.',
                },
            },
            {
                line: softly('yen'),
                why: {
                    en: 'A question begins with “may”, then “I”, then the verb.',
                    vi: 'Câu hỏi bắt đầu bằng “may”, rồi tới “I”, rồi động từ.',
                },
            },
        ],
    },
    open: {
        id: 'open',
        item: { en: 'To Bao', vi: 'Nhờ Bảo' },
        why: {
            en: 'The sheep must go out through the back door, and nobody may wake up. Ask Bao to open it without a sound.',
            vi: 'Cừu phải ra vườn bằng cửa sau, mà không được làm ai thức. Nhờ Bảo mở cửa thật khẽ.',
        },
        meaning: 'Bạn mở cửa khẽ giúp mình được không?',
        pieces: ['open', 'could', 'quietly', 'to open', 'the door', 'you'],
        answer: ['could', 'you', 'open', 'the door', 'quietly'],
        also: [['could', 'you', 'quietly', 'open', 'the door']],
        page: 2,
        reply: line(
            'bao',
            'Sure. Very, very quietly.',
            'Được. Thật, thật khẽ.',
            'happy',
        ),
        right: {
            en: '“Could you…?” asks somebody for help politely.',
            vi: '“Could you…?” là nhờ ai đó một cách lịch sự, rồi tới động từ nguyên mẫu.',
        },
        wrong: [
            {
                is: ['could you open the door'],
                free: true,
                line: line(
                    'bao',
                    'Sure! With a bang?',
                    'Được! Mở cái rầm nhé?',
                    'happy',
                ),
                why: {
                    en: 'Good so far. Kien is asleep: say how he should open it.',
                    vi: 'Câu đúng rồi, nhưng chú Kiên đang ngủ: dặn Bảo mở như thế nào?',
                },
            },
            {
                piece: 'to open',
                line: line(
                    'bao',
                    "Two open? There's only one door.",
                    'Hai cái mở? Có một cửa thôi mà.',
                    'panic',
                ),
                why: {
                    en: 'After “Could you” there is no “to”: open.',
                    vi: 'Sau “Could you” không có “to”: chỉ là “open”. Bảo nghe thành “two open”!',
                },
            },
            {
                line: softly('bao'),
                why: {
                    en: '“Could you”, then the verb, then what, then how.',
                    vi: 'Thứ tự: “Could you”, động từ, mở cái gì, mở như thế nào.',
                },
            },
        ],
    },
} as const satisfies Record<string, Ask>;
export type AskId = keyof typeof asks;

const whispers: Text = {
    en: 'Hanh whispers from her bed',
    vi: 'Hạnh thì thầm từ trên giường',
};
/** What Hanh tells you on the way. Only to be heard. */
export const ways = {
    desk: {
        id: 'desk',
        who: 'hanh',
        by: whispers,
        en: "You can't go past the bell. Go around the desk.",
        vi: 'Không đi qua chỗ cái chuông được đâu. Đi vòng qua bàn.',
        cover: 'around the desk',
    },
    wait: {
        id: 'wait',
        who: 'hanh',
        by: whispers,
        en: 'You should wait here. Somebody is turning over in bed.',
        vi: 'Nên đợi ở đây. Có người đang trở mình.',
        cover: 'wait',
    },
    gate: {
        id: 'gate',
        who: 'hanh',
        by: whispers,
        en: 'You must close the gate after the last one!',
        vi: 'Con cuối ra rồi thì phải đóng cổng!',
        cover: 'close the gate',
    },
} as const satisfies Record<string, Heard>;
export const followed: Record<keyof typeof ways, { right: Text; wrong: Text }> =
    {
        desk: {
            right: {
                en: "“can't go past the bell” was the warning, and “around the desk” the way.",
                vi: "“can't go past the bell” là không qua chỗ chuông được, nên Bu đi vòng quanh bàn.",
            },
            wrong: {
                en: 'A sheep bumped into the bell! Listen again (R): which way is free?',
                vi: 'Cừu húc trúng chuông rồi! Nghe lại (R): Hạnh bảo đi đường nào?',
            },
        },
        wait: {
            right: {
                en: '“should wait here” is good advice: Mr. Kien turned over and sleeps on.',
                vi: '“should wait here” là nên đợi ở đây. Chú Kiên trở mình xong lại ngủ tiếp.',
            },
            wrong: {
                en: 'Somebody is turning over. Listen again (R), and let go of all keys for a moment.',
                vi: 'Có người đang trở mình đó. Nghe lại (R), và thả hết phím ra một lát.',
            },
        },
        gate: {
            right: {
                en: '“must close the gate”: this time it was an order, and a good one.',
                vi: '“must close the gate” là phải đóng cổng. Đóng rồi thì cừu hết quay vào.',
            },
            wrong: {
                en: 'The gate was open, and three came back. Listen again (R): what must you do after the last one?',
                vi: 'Cổng còn mở nên ba con quay vào. Nghe lại (R): con cuối ra rồi thì phải làm gì?',
            },
        },
    };
export const notes = {
    loud: {
        en: 'Running makes noise. Walk, and everybody sleeps on.',
        vi: 'Chạy là ồn. Cứ đi bộ thì mọi người ngủ tiếp.',
    },
    boards: {
        en: 'These boards squeak! Something soft on top of them would help.',
        vi: 'Mấy tấm ván này kêu cọt kẹt! Phủ cái gì mềm lên là hết.',
    },
    lost: {
        en: 'Too fast for the sheep: the line broke. Walk calmly.',
        vi: 'Nhanh quá cừu theo không kịp, đứt hàng rồi. Đi từ từ thôi.',
    },
} satisfies Record<string, Text>;

export const said = {
    enter: line(
        'bu',
        'Excuse me. May I come in?',
        'Xin lỗi. Cháu vào được không ạ?',
    ),
    welcome: line(
        'yen',
        'You may. But please be quiet. And mind the sheep.',
        'Được. Nhưng nhớ giữ yên lặng. Và coi chừng mấy con cừu.',
        'tired',
    ),
    three: line(
        'bao',
        "It's the rule! I have three. I'm exhausted.",
        'Luật mà! Mình có ba con. Mệt rã rời.',
        'sleepy',
    ),
    me: line('kien', 'Was that me?', 'Còi của chú à?', 'nervous'),
    asleep: line(
        'bu',
        'Twelve sheep, and everybody is still asleep!',
        'Mười hai con cừu, mà mọi người vẫn ngủ!',
    ),
    note: line(
        'bu',
        'What\'s this note? "Tip for today: everybody should get enough SLEEP."',
        'Giấy gì đây? "Lời khuyên hôm nay: ai cũng nên NGỦ đủ."',
    ),
    read: line(
        'yen',
        'Yes, I read that this morning. Why?',
        'Ừ, sáng nay cô đọc câu đó. Sao thế?',
        'calm',
    ),
    sleep: {
        ...line(
            'bu',
            'Sleep! Not sheep! So what happened between you and the loudspeaker?',
            'Ngủ! Không phải cừu! Vậy chuyện gì xảy ra giữa cô và cái loa?',
        ),
        bu: 'surprise',
    },
    tower: line(
        'yen',
        'I read into an old microphone here. The sound goes through the tower.',
        'Cô đọc vào cái micro cũ ở đây. Tiếng đi qua tháp.',
        'surprised',
    ),
} satisfies Record<string, Line>;

export const nudges = {
    care: line(
        'bu',
        'Somebody here needs me. I can listen again.',
        'Có người đang cần mình. Nghe lại thử xem (R).',
    ),
    herd: line(
        'bu',
        'Sheep love grass. They walk behind it, if I am slow.',
        'Cừu mê cỏ. Mình cầm cỏ đi chậm thì chúng theo sau.',
    ),
};
export const tip: Text = {
    en: 'Walk, do not run: running is loud. R: hear it again. C: show the words.',
    vi: 'Trong phòng khám chỉ đi bộ: chạy là ồn. R: nghe lại. C: hiện lời.',
};
export const grammar: readonly { title: Text; note: Text }[] = [
    {
        title: { en: "should, shouldn't", vi: 'nên, không nên' },
        note: {
            en: "You should rest. · You shouldn't run.",
            vi: 'Lời khuyên. Sau should là động từ nguyên mẫu, không có “to”.',
        },
    },
    {
        title: { en: 'something warm', vi: 'gì đó ấm' },
        note: {
            en: 'something warm · something cold · nothing new',
            vi: 'Với something, nothing, somebody thì tính từ đứng sau.',
        },
    },
    {
        title: { en: 'May I…? Could you…?', vi: 'xin phép và nhờ' },
        note: {
            en: 'May I come in? · Could you open the window?',
            vi: 'May I…? là xin cho mình làm. Could you…? là nhờ người khác làm.',
        },
    },
    {
        title: { en: "couldn't", vi: 'đã không thể' },
        note: {
            en: "I couldn't walk yesterday. · I can't walk now.",
            vi: "“couldn't” là quá khứ của “can't”.",
        },
    },
];
