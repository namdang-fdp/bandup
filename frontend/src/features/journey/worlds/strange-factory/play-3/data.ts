/** Everything that is said, written and asked between the staff room and the control room. */
import type { Line } from '../../../data/types';
import { say, t, type Ask, type Slip } from '../kit/ask';
import type { Brief } from '../kit/desk';
import type { Tool } from '../kit/helper';
import type { ThingId } from './state';

export const quest = t(
    'Find out who changes the instructions',
    'Tìm xem ai sửa các tờ hướng dẫn',
);

/* Monday */

export type Name = 'cuc' | 'thoa' | 'vinh' | 'bolt';
export const talks: Record<
    ThingId,
    {
        who: 'cuc' | 'thoa' | 'vinh';
        name: ReturnType<typeof t>;
        ask: Line;
        tells: Line;
    }
> = {
    glasses: {
        who: 'cuc',
        name: t('A glasses case', 'Một cái hộp kính'),
        ask: say(
            'bu',
            'Were you here on Monday, Mrs. Cuc?',
            'Thứ Hai bà có ở đây không?',
        ),
        tells: say(
            'cuc',
            'No. I had my glasses repaired in town. I was there all day.',
            'Không. Bà đi sửa kính ngoài phố. Cả ngày ở đó.',
        ),
    },
    helmet: {
        who: 'thoa',
        name: t(
            'A motorbike helmet, very clean',
            'Một cái mũ bảo hiểm sạch bóng',
        ),
        ask: say('bu', 'And you, Ms. Thoa?', 'Còn chị?'),
        tells: say(
            'thoa',
            'I had my hair cut at nine. Then I had my motorbike washed.',
            'Chín giờ chị đi cắt tóc. Rồi đi rửa xe.',
        ),
    },
    roll: {
        who: 'vinh',
        name: t('An empty paper roll', 'Một cái lõi giấy rỗng'),
        ask: say('bu', "What's this, Vinh?", 'Cái gì đây Vinh?'),
        tells: say(
            'vinh',
            'The old paper roll. I had it changed on Monday.',
            'Lõi giấy cũ. Thứ Hai em cho thay.',
        ),
    },
};
export const ORDER: readonly ThingId[] = ['glasses', 'helmet', 'roll'];
export const question = {
    en: 'Who put the new roll in the machine?',
    vi: 'Ai đã lắp cuộn giấy mới?',
};
const away = say(
    'cuc',
    "I wasn't even here!",
    'Lúc đó tôi còn không có ở đây!',
);
export const guesses: Record<Name, { line: Line; why: string }> = {
    vinh: {
        line: say(
            'vinh',
            'Me? No. I said I had it changed!',
            'Em á? Không. Em nói em cho thay mà!',
        ),
        why: '"I had it changed" nghĩa là Vinh nhờ người khác thay. Tự thay thì Vinh đã nói "I changed it".',
    },
    bolt: {
        line: say(
            'bolt',
            'Yes. He asked me, and I did it. The new paper has words on the back.',
            'Phải. Cậu ấy nhờ, mình làm. Giấy mới có chữ ở mặt sau.',
        ),
        why: 'Vinh nói "I had it changed": có người thay giúp. Bà Cúc và cô Thoa đều ở ngoài phố, nên chỉ còn Bolt.',
    },
    cuc: {
        line: away,
        why: '"I had my glasses repaired in town": hôm đó bà Cúc ở ngoài phố cả ngày.',
    },
    thoa: {
        line: { ...away, who: 'thoa' },
        why: '"I had my hair cut... I had my motorbike washed": cô Thoa đi cắt tóc rồi đi rửa xe, không ở nhà máy.',
    },
};

export const said = {
    words: say(
        'bu',
        'Words on the back? I need to see that machine.',
        'Có chữ mặt sau? Mình phải xem cái máy đó.',
    ),
    pressure: say(
        'thoa',
        'The pressure is going up! Turn the big wheel at the end!',
        'Áp suất đang lên! Vặn cái bánh xe to ở cuối hành lang!',
    ),
    did: say(
        'vinh',
        'You did it! I have everything done by other people.',
        'Bạn làm được rồi! Em thì việc gì cũng đi nhờ.',
    ),
    four: say(
        'bu',
        'Me too! I had four things done in five minutes.',
        'Mình cũng vậy mà! Năm phút mình nhờ được bốn việc.',
    ),
    reading: say(
        'reword',
        "You're reading it! Nobody has ever read my work before.",
        'Bạn đang đọc kìa! Trước giờ chưa ai đọc bài của tôi.',
    ),
    order: say(
        'cuc',
        "That's the school's order! Without it, the truck can't leave!",
        'Đơn hàng của trường đó! Không có nó xe không đi được!',
    ),
};
export const sheet = {
    en: "Old: The bottle is filled with water. New: The water is filled with bottles. It sounds better, doesn't it?",
    vi: 'Cũ: Bình được đổ đầy nước. Mới: Nước được đổ đầy bình. Nghe hay hơn, đúng không?',
};
export const sheetWhy =
    'Cùng mấy từ đó, nhưng đổi chỗ thì đổi luôn nghĩa: cái gì được đổ đầy? Máy này thích chữ, nên cứ viết lại giấy.';

/* Four things to have done */

export type Wrong = {
    /** The V3 that does not help, and what the robot does then. */
    v3: string;
    tool: Tool;
    why: string;
    /** What the robot says while it does it. */
    says?: Line;
};
export type Job = Ask & { tool: Tool; wrong: readonly [Wrong, Wrong] };

/** `have opened the door`: you have done it yourself. */
const ownWork =
    (v3s: readonly string[]): Slip['when'] =>
    (pieces) => {
        const at = pieces.indexOf('have');
        return at >= 0 && v3s.includes(pieces[at + 1]);
    };
/** `opened have`: nobody understands that. */
const upside =
    (v3s: readonly string[]): Slip['when'] =>
    (pieces) => {
        const at = pieces.indexOf('have');
        return pieces.some((piece, i) => v3s.includes(piece) && i < at);
    };
function job(
    base: Omit<Job, 'slips' | 'answer' | 'to' | 'page' | 'order' | 'faces'> & {
        start: string;
        thing: string;
        v3: string;
    },
): Job {
    const { start, thing, v3, wrong, ...rest } = base;
    const v3s = [v3, ...wrong.map((each) => each.v3)];
    return {
        ...rest,
        wrong,
        to: 'bolt',
        faces: { right: 'happy', wrong: 'wary' },
        page: 0,
        answer: [start, 'have', thing, v3],
        order: `Nhờ làm hộ thì theo thứ tự: have, rồi món đồ (${thing}), rồi V3.`,
        slips: [
            ...wrong.map((each): Slip => ({
                when: (pieces) =>
                    pieces.join() === [start, 'have', thing, each.v3].join(),
                quiet: true,
                why: each.why,
            })),
            {
                when: ownWork(v3s),
                line: say(
                    'bolt',
                    'You have already done it? Great, then I can rest.',
                    'Bạn làm rồi hả? Hay quá, vậy mình nghỉ.',
                ),
                why: `"Have" đứng ngay trước V3 nghĩa là Bu đã tự làm xong. Nhờ người khác thì món đồ đứng giữa: have ${thing} + V3.`,
            },
            {
                when: upside(v3s),
                line: say('narrator', 'Bip?', 'Bíp?'),
                why: `Robot không hiểu. "Have" đi trước, rồi ${thing}, rồi mới tới V3.`,
            },
        ],
    };
}
export const jobs: readonly Job[] = [
    job({
        id: 'door',
        tool: 'spanner',
        start: 'I need to',
        thing: 'the door',
        v3: 'opened',
        item: t('The door is stuck', 'Cửa bị kẹt'),
        why: t(
            'Bu is too small for it. What should the robot do with the door?',
            'Bu nhỏ quá, không tự làm được. Nhờ robot làm gì với cái cửa?',
        ),
        pieces: [
            'painted',
            'the door',
            'I need to',
            'opened',
            'have',
            'washed',
        ],
        end: '.',
        meaning: 'Mình cần nhờ mở cái cửa.',
        right: 'Người khác mở giúp: have + món đồ + V3. Cửa được mở nên đi qua được.',
        wrong: [
            {
                v3: 'painted',
                tool: 'brush',
                why: 'Câu đúng ngữ pháp, robot làm đúng y: sơn cửa. Cửa thành màu hồng nhưng vẫn đóng. Cần việc gì để đi qua?',
            },
            {
                v3: 'washed',
                tool: 'mop',
                why: 'Câu đúng ngữ pháp, robot làm đúng y: rửa cửa. Cửa bóng loáng nhưng vẫn đóng. Cần việc gì để đi qua?',
            },
        ],
    }),
    job({
        id: 'pipe',
        tool: 'spanner',
        start: 'can I',
        thing: 'the pipe',
        v3: 'repaired',
        item: t('The pipe is broken', 'Ống nước bị thủng'),
        why: t(
            'Water shoots across the corridor. What should the robot do with the pipe?',
            'Nước phun ngang đường. Nhờ robot làm gì với cái ống?',
        ),
        pieces: ['have', 'removed', 'the pipe', 'repaired', 'can I', 'cleaned'],
        meaning: 'Mình nhờ sửa cái ống được không?',
        right: 'Người khác sửa giúp: have the pipe repaired. Ống được sửa thì nước hết phun.',
        wrong: [
            {
                v3: 'removed',
                tool: 'spanner',
                why: 'Câu đúng ngữ pháp, robot làm đúng y: tháo ống ra. Nước phun mạnh gấp đôi, nên robot phải lắp lại.',
            },
            {
                v3: 'cleaned',
                tool: 'mop',
                why: 'Câu đúng ngữ pháp, robot làm đúng y: lau ống. Ống sạch bóng, nhưng vẫn phun nước.',
            },
        ],
    }),
    job({
        id: 'floor',
        tool: 'mop',
        start: "I'd like to",
        thing: 'the floor',
        v3: 'cleaned',
        item: t('There is oil on the floor', 'Sàn đầy dầu'),
        why: t(
            'One step, and you slide back. What should the robot do with the floor?',
            'Bước lên là trượt về đầu. Nhờ robot làm gì với cái sàn?',
        ),
        pieces: [
            'measured',
            "I'd like to",
            'cleaned',
            'photographed',
            'the floor',
            'have',
        ],
        end: '.',
        meaning: 'Mình muốn nhờ lau cái sàn.',
        right: 'Người khác lau giúp: have the floor cleaned. Sàn hết dầu thì hết trơn.',
        wrong: [
            {
                v3: 'measured',
                tool: 'tape',
                says: say('narrator', 'Twelve metres!', 'Mười hai mét!'),
                why: 'Câu đúng ngữ pháp, robot làm đúng y: đo cái sàn. Giờ biết sàn dài mười hai mét, nhưng vẫn trơn.',
            },
            {
                v3: 'photographed',
                tool: 'camera',
                why: 'Câu đúng ngữ pháp, robot làm đúng y: chụp hình cái sàn. Hình đẹp, nhưng sàn vẫn trơn.',
            },
        ],
    }),
    job({
        id: 'wheel',
        tool: 'can',
        start: 'we must',
        thing: 'the wheel',
        v3: 'oiled',
        item: t('The wheel is full of rust', 'Bánh xe bị rỉ cứng'),
        why: t(
            'It does not move at all. What should the robot do with the wheel?',
            'Nó không nhúc nhích. Nhờ robot làm gì với cái bánh xe?',
        ),
        pieces: ['tied', 'have', 'oiled', 'we must', 'wrapped', 'the wheel'],
        end: '.',
        meaning: 'Chúng ta phải nhờ tra dầu cho cái bánh xe.',
        right: 'Người khác tra dầu giúp: have the wheel oiled. Có dầu thì bánh xe rỉ quay được.',
        wrong: [
            {
                v3: 'tied',
                tool: 'rope',
                why: 'Câu đúng ngữ pháp, robot làm đúng y: buộc bánh xe lại. Giờ nó càng không quay, robot phải cởi ra.',
            },
            {
                v3: 'wrapped',
                tool: 'none',
                why: 'Câu đúng ngữ pháp, robot làm đúng y: gói bánh xe thành hộp quà. Đẹp, nhưng không vặn được.',
            },
        ],
    }),
];

export const briefs = {
    ask: {
        title: t('Where was everybody on Monday?', 'Thứ Hai ai ở đâu?'),
        found: t(
            'The papers come out of the control room, and nobody has been in there since Monday.',
            'Giấy in ra từ phòng điều khiển, mà từ thứ Hai không ai vào đó.',
        ),
        why: t(
            'Somebody did something to that machine on Monday. Bu wants to know who.',
            'Thứ Hai có người đã đụng vào cái máy đó. Bu muốn biết là ai.',
        ),
        steps: [
            t(
                'Three things lie around in the staff room. Take one with E.',
                'Trong phòng nghỉ có ba món đồ. Bấm E để cầm lên.',
            ),
            t(
                'Show it to the one it belongs to, and listen to where they were.',
                'Đưa cho chủ của nó, rồi nghe người đó kể thứ Hai ở đâu.',
            ),
            t(
                'Listen well: did they do it, or did somebody do it for them?',
                'Để ý kỹ: họ tự làm, hay có người làm cho họ?',
            ),
        ],
    },
    who: {
        title: t('Who changed the roll?', 'Ai đã thay cuộn giấy?'),
        found: t(
            'Three people have told you about Monday. Their words stay on the screen.',
            'Ba người đã kể chuyện thứ Hai. Lời của họ vẫn nằm trên màn hình.',
        ),
        why: t(
            'The one who put in the new roll was the last one at the machine.',
            'Người lắp cuộn giấy mới là người cuối cùng đụng vào cái máy.',
        ),
        steps: [
            t('Read the three answers again.', 'Đọc lại ba câu trả lời.'),
            t(
                'Who did it with their own hands? Go there and press E.',
                'Ai đã tự tay lắp? Đi tới người đó và bấm E.',
            ),
        ],
    },
    hall: {
        title: t('Have it done', 'Nhờ robot làm hộ'),
        found: t(
            'Bolt put in paper with words on the back. Now the machine writes by itself!',
            'Bolt đã lắp cuộn giấy có chữ ở mặt sau. Giờ cái máy tự viết!',
        ),
        why: t(
            'The boiler is about to blow, and its wheel is at the end of the corridor, next to the control room.',
            'Nồi hơi sắp quá áp. Bánh xe để xả nằm cuối hành lang, ngay cạnh phòng điều khiển.',
        ),
        steps: [
            t(
                'Four places are blocked. Go there and press E to ask a robot.',
                'Có bốn chỗ kẹt. Tới nơi, bấm E để nhờ robot.',
            ),
            t(
                'The robots do exactly what you say, also when it is silly.',
                'Robot làm đúng y điều bạn nói, kể cả điều ngớ ngẩn.',
            ),
            t(
                'The hand of the gauge goes up. At ten it blows, and you go back one place.',
                'Kim áp suất lên dần. Tới 10 thì xả hơi, bạn bị đẩy lùi một chỗ.',
            ),
        ],
    },
} satisfies Record<string, Brief>;

export const ventWhy =
    'Kim tới 10 nên van tự xả hơi, Bu bị đẩy lùi một chỗ. Những việc đã nhờ xong vẫn còn nguyên.';
export const nudges = {
    ask: say(
        'bu',
        'Whose thing is this? I can ask.',
        'Món này của ai nhỉ? Hỏi thử xem.',
    ),
    who: say(
        'bu',
        'One of them only asked somebody else to do it.',
        'Có một người chỉ nhờ người khác làm thôi.',
    ),
};
export const grammar = [
    {
        title: t('have + thing + V3', 'nhờ người khác làm'),
        note: t(
            'I need to have the door opened.',
            'Have, rồi món đồ, rồi V3. Người khác làm cho mình.',
        ),
    },
    {
        title: t('had + thing + V3', 'đã nhờ làm'),
        note: t(
            'I had my glasses repaired. I had it changed.',
            'Chuyện đã qua thì dùng had. Người làm không phải là "I".',
        ),
    },
    {
        title: t('have + V3', 'đã tự làm xong'),
        note: t(
            'I have opened the door.',
            'V3 đứng ngay sau have: mình đã tự làm rồi, không nhờ ai.',
        ),
    },
];
export const tip = t(
    'Say what you want to have done: the robots take you at your word.',
    'Nói điều bạn muốn nhờ làm. Robot hiểu đúng y từng chữ.',
);
