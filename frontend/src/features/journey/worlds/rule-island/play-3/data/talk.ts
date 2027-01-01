/** Everything that is said in chapter 3, word for word after the script. */
import type { Line, Text } from '../../../../data/types';
import type { Ask, Choice } from '../../place/asks';
import type { Heard } from '../../place/desk';

const line = (
    who: Line['who'],
    en: string,
    vi: string,
    pose?: Line['pose'],
): Line => ({ who, en, vi, pose });
const what = (who: Line['who']): Line =>
    line(
        who,
        'What was that?',
        'Gì cơ?',
        who === 'bao' ? 'panic' : who === 'kien' ? 'nervous' : 'worried',
    );

export const asks = {
    coach: {
        id: 'coach',
        item: { en: 'To Hanh', vi: 'Mời Hạnh' },
        why: {
            en: 'Hanh knows all about races, but her ankle needs rest. Invite her to be the coach.',
            vi: 'Hạnh rành chạy đua, nhưng cổ chân phải nghỉ. Mời bạn ấy làm huấn luyện viên.',
        },
        meaning: 'Bạn muốn làm huấn luyện viên của bọn mình không?',
        pieces: ['you', 'our coach', 'to be', 'like', 'would', 'do'],
        answer: ['would', 'you', 'like', 'to be', 'our coach'],
        page: 1,
        reply: line(
            'hanh',
            "Me? I'd love to! I can't run, but I can shout.",
            'Mình á? Thích quá! Mình không chạy được, nhưng hét được.',
            'proud',
        ),
        right: {
            en: '“Would you like to…?” is an invitation.',
            vi: '“Would you like to…?” là lời mời, rồi tới động từ nguyên mẫu.',
        },
        wrong: [
            {
                is: ['do you like to be our coach'],
                line: line(
                    'hanh',
                    "Do I like it? I haven't started yet!",
                    'Mình có thích không á? Mình đã bắt đầu đâu!',
                    'worried',
                ),
                why: {
                    en: '“Do you like…?” asks about what she always likes. An invitation begins with “Would”.',
                    vi: '“Do you like…?” là hỏi sở thích. Mời thì bắt đầu bằng “Would you like…?”.',
                },
            },
            {
                is: ['would you like our coach'],
                free: true,
                line: line(
                    'hanh',
                    'Who is your coach?',
                    'Huấn luyện viên của bạn là ai?',
                    'worried',
                ),
                why: {
                    en: 'Nearly. She shall not like the coach but be the coach: add that.',
                    vi: 'Gần đúng rồi. Không phải thích huấn luyện viên, mà là làm huấn luyện viên: thêm ý đó.',
                },
            },
            {
                line: what('hanh'),
                why: {
                    en: '“Would”, then “you”, then “like”, then “to be” and what.',
                    vi: 'Thứ tự: “Would”, “you”, “like”, rồi “to be” và làm gì.',
                },
            },
        ],
    },
    climbing: {
        id: 'climbing',
        item: { en: 'To Bao', vi: 'Hỏi Bảo' },
        why: {
            en: 'There is a high wall on the track. Ask Bao whether he likes going up things.',
            vi: 'Đường đua có bức tường cao. Hỏi xem Bảo có thích leo trèo không.',
        },
        meaning: 'Bạn có thích leo trèo không?',
        pieces: ['to climb', 'enjoy', 'do', 'climbing', 'you'],
        answer: ['do', 'you', 'enjoy', 'climbing'],
        page: 0,
        reply: line(
            'bao',
            "Yes, I love it! I'm a bit nervous, but I'm ready.",
            'Có, mình mê luôn! Hơi hồi hộp, nhưng mình sẵn sàng.',
            'happy',
        ),
        right: {
            en: 'After “enjoy” the verb takes “-ing”.',
            vi: 'Sau “enjoy” thì động từ thêm “-ing”: “climbing”.',
        },
        wrong: [
            {
                is: ['do you enjoy to climb'],
                line: line(
                    'bao',
                    'Enjoy... to? Enjoy what?',
                    'Thích... để? Thích gì cơ?',
                    'panic',
                ),
                why: {
                    en: '“enjoy” never has “to” behind it: enjoy climbing.',
                    vi: 'Sau “enjoy” không có “to”: phải là “enjoy climbing”.',
                },
            },
            {
                is: ['do you enjoy'],
                line: line('bao', 'Enjoy what?', 'Thích gì cơ?', 'panic'),
                why: {
                    en: 'Something is missing: does he like it, and what?',
                    vi: 'Còn thiếu: có thích không, và thích làm gì?',
                },
            },
            {
                line: what('bao'),
                why: {
                    en: '“Do you”, then “enjoy”, then what he does.',
                    vi: 'Thứ tự: “Do you”, rồi “enjoy”, rồi việc gì.',
                },
            },
        ],
    },
    win: {
        id: 'win',
        item: { en: 'To Mr. Kien', vi: 'Nói với chú Kiên' },
        why: {
            en: 'The key opens the tower where the drum is. Tell him that your team is after it.',
            vi: 'Chìa khoá đó mở được tháp có tiếng trống. Nói là bọn mình muốn thắng nó.',
        },
        meaning: 'Bọn cháu muốn thắng chìa khoá.',
        end: '.',
        pieces: ['winning', 'to win', 'want', 'the key', 'we'],
        answer: ['we', 'want', 'to win', 'the key'],
        page: 1,
        reply: line(
            'kien',
            'Then you have to beat me. Ready, steady, go!',
            'Vậy phải thắng chú đã. Sẵn sàng, chuẩn bị, chạy!',
            'happy',
        ),
        right: {
            en: 'After “want” comes “to” and the verb.',
            vi: 'Sau “want” là “to” + động từ: “want to win”.',
        },
        wrong: [
            {
                is: ['we want winning the key', 'we want the key winning'],
                line: line(
                    'kien',
                    'A winning key? This one is normal.',
                    'Chìa khoá chiến thắng à? Cái này bình thường thôi.',
                    'nervous',
                ),
                why: {
                    en: '“want” takes “to”, not “-ing”.',
                    vi: '“want” đi với “to”, không đi với “-ing”.',
                },
            },
            {
                is: ['we want the key', 'we want to win'],
                free: true,
                line: line(
                    'kien',
                    'Everybody does. And how will you get it?',
                    'Ai chẳng muốn. Thế làm sao lấy được?',
                    'happy',
                ),
                why: {
                    en: 'Good so far. Say both: that you want to win, and what.',
                    vi: 'Câu đúng rồi, nhưng nói cho đủ: muốn thắng, và thắng cái gì.',
                },
            },
            {
                line: what('kien'),
                why: {
                    en: 'Who, then “want”, then what you want to do.',
                    vi: 'Thứ tự: ai, rồi “want”, rồi muốn làm gì.',
                },
            },
        ],
    },
    talk: {
        id: 'talk',
        item: { en: 'To Bao', vi: 'Hét với Bảo' },
        why: {
            en: 'Bao has stopped and chats with the crowd, and Mr. Kien is coming! No more chatting, and off he goes.',
            vi: 'Bảo dừng lại tán gẫu với khán giả, mà chú Kiên sắp tới! Bảo bạn thôi nói và chạy đi.',
        },
        meaning: 'Thôi nói và chạy đi!',
        end: '!',
        pieces: ['to talk', 'and', 'talking', 'running', 'stop', 'start'],
        answer: ['stop', 'talking', 'and', 'start', 'running'],
        also: [['start', 'running', 'and', 'stop', 'talking']],
        page: 2,
        reply: line(
            'bao',
            'Oops! Sorry, coach!',
            'Ối! Xin lỗi huấn luyện viên!',
            'panic',
        ),
        right: {
            en: '“stop talking” is to talk no more.',
            vi: '“stop talking” là thôi không nói nữa. “start running” là bắt đầu chạy.',
        },
        wrong: [
            {
                is: [
                    'stop to talk and start running',
                    'start running and stop to talk',
                    'stop to talk',
                ],
                line: line(
                    'bao',
                    "OK! So, how's your mum?",
                    'Ừ! Thế mẹ bạn khoẻ không?',
                    'happy',
                ),
                why: {
                    en: '“stop to talk” is to stand still in order to talk. That is what he does!',
                    vi: '“stop to talk” là dừng lại để nói chuyện. Bảo làm đúng y như vậy!',
                },
            },
            {
                is: [
                    'start talking and stop running',
                    'stop running and start talking',
                ],
                line: line(
                    'bao',
                    "Finally! You're a great coach.",
                    'Cuối cùng cũng được! Bạn là huấn luyện viên tuyệt vời.',
                    'happy',
                ),
                why: {
                    en: 'The other way round: what shall he stop, and what shall he start?',
                    vi: 'Ngược rồi: thôi việc gì, và bắt đầu việc gì?',
                },
            },
            {
                is: ['stop talking', 'start running'],
                free: true,
                line: line('bao', 'And then?', 'Rồi sao nữa?', 'happy'),
                why: {
                    en: 'Good, but say both things: what to stop and what to start.',
                    vi: 'Đúng rồi, nhưng nói đủ cả hai việc: thôi gì, và bắt đầu gì.',
                },
            },
            {
                line: what('bao'),
                why: {
                    en: 'Two short orders with “and” between them. After “stop” and “start” use “-ing”.',
                    vi: 'Hai lời giục ngắn, ở giữa là “and”. Sau “stop” và “start” dùng “-ing”.',
                },
            },
        ],
    },
    flag: {
        id: 'flag',
        item: { en: 'To Bao', vi: 'Dặn Bảo' },
        why: {
            en: 'Only who touches the flag has won. Bao dreams a lot: remind him.',
            vi: 'Phải chạm vào lá cờ mới tính là thắng. Bảo hay quên lắm: dặn bạn ấy.',
        },
        meaning: 'Đừng quên chạm vào lá cờ!',
        end: '!',
        pieces: ['the flag', 'forget', 'touching', "don't", 'to touch'],
        answer: ["don't", 'forget', 'to touch', 'the flag'],
        page: 2,
        reply: line('bao', 'Got it, coach!', 'Rõ, huấn luyện viên!', 'happy'),
        right: {
            en: '“forget to do”: something that is still to be done.',
            vi: '“forget to touch”: quên việc sắp phải làm. Việc chưa làm thì dùng “to”.',
        },
        wrong: [
            {
                is: ["don't forget touching the flag"],
                line: line(
                    'bao',
                    "I'll never forget it. What a flag!",
                    'Mình sẽ không bao giờ quên. Lá cờ đẹp quá!',
                    'happy',
                ),
                why: {
                    en: '“forget touching” is about a memory. He has not touched it yet: use “to”.',
                    vi: '“forget touching” là quên chuyện đã làm rồi. Bảo chưa chạm cờ, nên dùng “to touch”.',
                },
            },
            {
                is: [
                    "don't forget the flag",
                    "don't touch the flag",
                    "don't forget",
                ],
                free: true,
                line: line(
                    'bao',
                    'What about the flag?',
                    'Lá cờ làm sao?',
                    'panic',
                ),
                why: {
                    en: 'Nearly. Say what he has to do with the flag.',
                    vi: 'Gần đúng rồi. Nói rõ phải làm gì với lá cờ.',
                },
            },
            {
                line: what('bao'),
                why: {
                    en: "“Don't forget”, then “to” and the verb, then what.",
                    vi: "Thứ tự: “Don't forget”, rồi “to” + động từ, rồi cái gì.",
                },
            },
        ],
    },
} as const satisfies Record<string, Ask>;
export type AskId = keyof typeof asks;

/** What Bao can and cannot do. Only to be heard, until the team stands. */
export const bao: Heard = {
    id: 'bao',
    who: 'bao',
    by: { en: 'Bao tells', vi: 'Bảo kể' },
    en: "I don't mind climbing, and I'm good at jumping. But I can't stand getting wet!",
    vi: 'Leo trèo thì mình không ngại, và mình nhảy giỏi. Nhưng mình chịu không nổi bị ướt!',
    cover: 'getting wet',
    pose: 'sleepy',
};
const wet = line(
    'bao',
    "I said wet! I can't stand it!",
    'Mình nói là ướt mà! Mình chịu không nổi!',
    'panic',
);
const so: Text = {
    en: 'Each part of the track needs the right runner. Listen to Bao again with R.',
    vi: 'Mỗi chặng phải giao đúng người thì mới thắng. Nghe lại lời Bảo: bấm R.',
};
/** Who runs which part. */
export const legs: readonly Choice[] = [
    {
        id: 'water',
        ask: {
            en: 'Who wades through the water?',
            vi: 'Chặng lội nước: ai đi?',
        },
        so,
        options: [
            {
                text: { en: 'Bao', vi: 'Bảo' },
                line: wet,
                why: {
                    en: "“can't stand getting wet”: he hates it. He put one toe in and ran back.",
                    vi: "“can't stand getting wet” là không chịu nổi bị ướt. Bảo nhúng một ngón chân rồi chạy về.",
                },
            },
            {
                text: { en: 'Bu', vi: 'Bu' },
                right: true,
                why: {
                    en: "“can't stand getting wet”: Bao hates water, so Bu goes.",
                    vi: "“can't stand getting wet”: Bảo ghét bị ướt, nên Bu lội.",
                },
            },
        ],
    },
    {
        id: 'wall',
        ask: {
            en: 'Who climbs over the wall?',
            vi: 'Chặng leo tường: ai leo?',
        },
        so,
        options: [
            {
                text: { en: 'Bao', vi: 'Bảo' },
                right: true,
                why: {
                    en: "“I don't mind climbing”: that is fine with him.",
                    vi: "“I don't mind climbing” là không ngại leo trèo. Giao cho Bảo.",
                },
            },
            {
                text: { en: 'Bu', vi: 'Bu' },
                why: {
                    en: "Bu has short legs, and Bao said “I don't mind climbing”.",
                    vi: "Chân Bu ngắn lắm, mà Bảo nói “I don't mind climbing”: không ngại leo.",
                },
            },
        ],
    },
    {
        id: 'tiles',
        ask: {
            en: 'Who jumps from block to block?',
            vi: 'Chặng nhảy ô: ai nhảy?',
        },
        so,
        options: [
            {
                text: { en: 'Bao', vi: 'Bảo' },
                right: true,
                why: {
                    en: "“I'm good at jumping”: after “at” comes “-ing”.",
                    vi: "“I'm good at jumping” là nhảy giỏi. Giao luôn cho Bảo.",
                },
            },
            {
                text: { en: 'Bu', vi: 'Bu' },
                why: {
                    en: 'Bu jumps well too, but Bao said that he is good at it.',
                    vi: "Bu cũng nhảy được, nhưng Bảo mới là người nói “I'm good at jumping”.",
                },
            },
        ],
    },
];

const shouts: Text = { en: 'Hanh, in your ear', vi: 'Hạnh hét vào tai Bu' };
export type OrderId = 'sheep' | 'wet' | 'drink' | 'ropes' | 'belt' | 'bell';
/** What the coach says on the way. Only to be heard, and then you do it, or you do not. */
export const orders = {
    sheep: {
        id: 'sheep',
        who: 'hanh',
        by: shouts,
        en: "Keep running! Don't stop to look at the sheep!",
        vi: 'Cứ chạy tiếp! Đừng dừng lại ngắm cừu!',
        cover: "Don't stop",
    },
    wet: {
        id: 'wet',
        who: 'hanh',
        by: shouts,
        en: 'Stop running! The floor is wet. Start walking!',
        vi: 'Đừng chạy nữa! Sàn ướt. Chuyển sang đi bộ!',
        cover: 'Stop running',
    },
    drink: {
        id: 'drink',
        who: 'hanh',
        by: shouts,
        en: 'Stop to drink some water. You need it!',
        vi: 'Dừng lại uống nước. Bạn cần đấy!',
        cover: 'Stop to drink',
    },
    ropes: {
        id: 'ropes',
        who: 'hanh',
        by: shouts,
        en: 'Avoid touching the ropes!',
        vi: 'Tránh chạm vào dây!',
        cover: 'Avoid',
    },
    belt: {
        id: 'belt',
        who: 'hanh',
        by: shouts,
        en: 'Try to stay on the left. The right side is moving!',
        vi: 'Cố chạy bên trái. Bên phải đang trôi!',
        cover: 'left',
    },
    bell: {
        id: 'bell',
        who: 'hanh',
        by: shouts,
        en: 'Remember to ring the bell before the last corner!',
        vi: 'Nhớ bấm chuông trước khúc cua cuối!',
        cover: 'ring the bell',
    },
} as const satisfies Record<OrderId, Heard>;

export const results: Record<OrderId, { right: Text; wrong: Text }> = {
    sheep: {
        right: {
            en: "“Don't stop to look”: do not stand still in order to look. Bu ran on.",
            vi: "“Don't stop to look” là đừng dừng lại để ngắm. Bu chạy luôn, cừu không kịp bu lại.",
        },
        wrong: {
            en: '“Keep running!” was to go on. Bu stopped, and the sheep came.',
            vi: '“Keep running!” là cứ chạy tiếp. Bu dừng lại nên cừu bu tới.',
        },
    },
    wet: {
        right: {
            en: '“Stop running” is to run no more: Bu walked over the wet floor.',
            vi: '“Stop running” là thôi chạy. Bu chuyển sang đi bộ nên không trượt.',
        },
        wrong: {
            en: '“Stop running!” is to run no more. Let go of Shift on the wet floor.',
            vi: '“Stop running!” là thôi chạy. Sàn ướt thì thả Shift ra mà đi bộ.',
        },
    },
    drink: {
        right: {
            en: '“Stop to drink” is to stand still in order to drink.',
            vi: '“Stop to drink” là dừng lại để uống, khác với “stop drinking” là thôi uống.',
        },
        wrong: {
            en: '“Stop to drink” is to stand still and drink. Bu ran past, and is out of breath.',
            vi: '“Stop to drink” là dừng lại để uống nước. Bu chạy luôn nên hết hơi.',
        },
    },
    ropes: {
        right: {
            en: '“Avoid touching”: do not touch. After “avoid” comes “-ing”.',
            vi: '“Avoid touching” là tránh chạm vào. Sau “avoid” dùng “-ing”.',
        },
        wrong: {
            en: '“Avoid touching the ropes” is to stay away from them. Go through the gaps.',
            vi: '“Avoid touching the ropes” là tránh chạm dây. Lách qua khoảng trống nhé.',
        },
    },
    belt: {
        right: {
            en: '“Try to stay on the left”: the left side stood still.',
            vi: '“Try to stay on the left” là cố chạy bên trái. Bên trái đứng yên nên không bị đẩy lùi.',
        },
        wrong: {
            en: '“left” was the word. The right side rolls back.',
            vi: 'Hạnh nói “left” là bên trái. Bên phải là băng chuyền, nó đẩy Bu lùi lại.',
        },
    },
    bell: {
        right: {
            en: '“Remember to ring”: something that was still to be done. The gate is open.',
            vi: '“Remember to ring” là nhớ bấm, việc chưa làm thì dùng “to”. Cổng cuối mở rồi.',
        },
        wrong: {
            en: '“Remember to ring the bell before the last corner”: go back and ring it, or the gate stays shut.',
            vi: '“Remember to ring the bell before the last corner”: quay lại bấm chuông, không thì cổng không mở.',
        },
    },
};
export const notes = {
    climb: {
        en: 'Bao is on the wall: press Space again and again',
        vi: 'Bảo leo tường: bấm Space liên tục',
    },
    hop: {
        en: 'Bao jumps: press Space when the next block is up',
        vi: 'Bảo nhảy ô: bấm Space lúc ô kế tiếp nổi lên',
    },
    splash: {
        en: 'The block was down. Wait until it comes up, then jump.',
        vi: 'Ô đó đang chìm. Đợi nó nổi lên rồi hãy nhảy.',
    },
    lost: {
        en: 'Two or more mistakes, and Mr. Kien was first. Only the second half again.',
        vi: 'Sai từ hai lệnh nên chú Kiên về trước. Chạy lại nửa sau thôi, các chặng đổi chỗ rồi đó.',
    },
} satisfies Record<string, Text>;

export const said = {
    rule: line(
        'yen',
        'Good morning! You must watch both hands!',
        'Chào buổi sáng! Phải nhìn cả hai tay!',
    ),
    hands: line(
        'kien',
        "I can't see where I'm going, but rules are rules.",
        'Chú không thấy mình đang đi đâu, nhưng luật là luật.',
        'nervous',
    ),
    prize: line(
        'kien',
        'The winner gets this key. I hope to keep it!',
        'Ai thắng thì được chìa khoá này. Chú mong là giữ được nó!',
        'happy',
    ),
    again: line('kien', 'Best of three?', 'Đấu ba ván nhé?', 'nervous'),
    won: line(
        'hanh',
        "We won! I'm so proud of you both!",
        'Thắng rồi! Mình tự hào về cả hai lắm!',
        'proud',
    ),
    key: line(
        'kien',
        "I don't enjoy losing. But you were faster. Here you are.",
        'Chú không thích thua. Nhưng các cháu nhanh hơn. Của cháu đây.',
        'nervous',
    ),
    radio: line(
        'kien',
        'Take this radio, too. I painted that tower years ago, so I know every floor.',
        'Cầm cả bộ đàm này nữa. Hồi xưa chú sơn cái tháp đó, nên tầng nào chú cũng biết.',
        'happy',
    ),
    hm: {
        ...line(
            'bu',
            'Both hands... Watch, or wash?',
            'Cả hai tay... Nhìn, hay rửa?',
        ),
        bu: 'think',
    },
} satisfies Record<string, Line>;

export const nudges = {
    team: line(
        'bu',
        'I need a team for this race.',
        'Muốn đua thì mình cần một đội.',
    ),
    race: line(
        'bu',
        'What did Hanh say? I can hear it again.',
        'Hạnh vừa nói gì nhỉ? Nghe lại thử (R).',
    ),
};
export const tip: Text = {
    en: 'Hold Shift to run. Your coach tells you what to do: R hears it again, C shows the words.',
    vi: 'Giữ Shift để chạy. Làm theo lời Hạnh: R nghe lại, C hiện lời.',
};
export const grammar: readonly { title: Text; note: Text }[] = [
    {
        title: { en: 'with -ing', vi: 'dùng -ing' },
        note: {
            en: 'enjoy climbing · keep running · avoid touching · good at jumping',
            vi: "Sau enjoy, keep, avoid, don't mind, can't stand và sau giới từ (at, of…).",
        },
    },
    {
        title: { en: 'with to', vi: 'dùng to' },
        note: {
            en: 'want to win · hope to win · would like to play',
            vi: 'Sau want, hope, would like, try. Mời: Would you like to…?',
        },
    },
    {
        title: { en: 'stop, forget, remember', vi: 'đổi nghĩa' },
        note: {
            en: "Stop drinking! · Stop to drink. · Don't forget to lock the door.",
            vi: 'stop doing: thôi không làm nữa. stop to do: dừng lại để làm. forget/remember to do: việc chưa làm.',
        },
    },
];
