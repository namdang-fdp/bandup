/** What is said in chapter 4, and why each answer is right or wrong. */
import type { Line, Text } from '../../../data/types';
import { bay, bu, duy, lam, pip, tree } from '../kit/lines';
import type { ExitId } from '../place/spots';

const t = (en: string, vi: string): Text => ({ en, vi });

/* Which way did Pip go? */

export type WitnessId = 'duy' | 'lam' | 'bay';
/** Three ways out that somebody knows something about. */
export type WayId = Exclude<ExitId, 'burrow'>;
export const ways: Record<
    WayId,
    {
        who: WitnessId;
        line: Line;
        /** What is to be seen there. */
        sight: Text;
        /** Did he go this way? The second one is right. */
        options: readonly [Text, Text];
        /** Why not. */
        why: Text;
        /** What happens when you go there yourself. */
        no: Text;
    }
> = {
    mud: {
        who: 'duy',
        line: duy(
            'If he had crossed the mud, he would have left footprints.',
            'Nếu nó băng qua bùn thì đã để lại dấu chân.',
        ),
        sight: t(
            'The mud is flat. No footprints anywhere.',
            'Bùn phẳng lì, không có dấu chân nào.',
        ),
        options: [
            t('He crossed the mud.', 'Pip đã băng qua bùn.'),
            t("He didn't cross the mud.", 'Pip không băng qua bùn.'),
        ],
        why: t(
            'No footprints, so the "If" part did not happen: he did not cross the mud.',
            'Không có dấu chân, vậy vế "If" không xảy ra: Pip không qua bùn.',
        ),
        no: t(
            'Bu is stuck in the mud, and now there are footprints! Before, there were none.',
            'Bu lún tới gối, và giờ mới có dấu chân! Lúc nãy bùn đâu có dấu nào.',
        ),
    },
    bell: {
        who: 'lam',
        line: lam(
            'If he had used the bridge, the bell would have rung.',
            'Nếu nó qua cầu thì chuông đã kêu.',
        ),
        sight: t(
            'The counter next to the bell says: 0 today.',
            'Máy đếm cạnh chuông ghi: hôm nay 0 lần.',
        ),
        options: [
            t('He used the bridge.', 'Pip đã qua cầu.'),
            t("He didn't use the bridge.", 'Pip không qua cầu.'),
        ],
        why: t(
            'The bell did not ring today, so he did not use the bridge.',
            'Hôm nay chuông không kêu lần nào, vậy Pip không qua cầu.',
        ),
        no: t(
            'What a noise! With Pip it would have been the same, but the counter says 0.',
            'Chuông kêu inh ỏi! Pip mà qua thì cũng kêu vậy, nhưng máy đếm ghi 0.',
        ),
    },
    wall: {
        who: 'bay',
        line: bay(
            'If he had climbed the wall, the birds would have flown away.',
            'Nếu nó trèo tường thì chim đã bay đi.',
        ),
        sight: t(
            'Four birds sit on the wall. All of them are asleep.',
            'Bốn con chim đậu trên tường, con nào cũng đang ngủ.',
        ),
        options: [
            t('He climbed the wall.', 'Pip đã trèo tường.'),
            t("He didn't climb the wall.", 'Pip không trèo tường.'),
        ],
        why: t(
            'The birds are still here, so nobody has climbed the wall.',
            'Chim vẫn còn ngủ trên tường, vậy chưa ai trèo qua đó.',
        ),
        no: t(
            'All the birds fly up! They would not have slept if Pip had been here.',
            'Chim bay toán loạn! Pip mà trèo thì chim đâu còn ngủ ở đó.',
        ),
    },
};
export const WAYS = Object.keys(ways) as WayId[];
export const WITNESSES: Record<WitnessId, WayId> = {
    duy: 'mud',
    lam: 'bell',
    bay: 'wall',
};

/* After him! */

export type Turn = {
    who: WitnessId;
    line: Line;
    right: Text;
    wrong: Text;
};
export const turns: readonly Turn[] = [
    {
        who: 'duy',
        line: duy(
            "If you turn right, you'll lose him!",
            'Rẽ phải là mất dấu nó đó!',
        ),
        right: t(
            'Right is where you lose him, so left it is.',
            'Rẽ phải thì "lose him", nên rẽ trái là đúng!',
        ),
        wrong: t(
            '"If you turn right, you\'ll lose him": this way ends here. Turn around.',
            '"Turn right" thì "lose him": ngõ cụt rồi. Quay lại, rẽ trái!',
        ),
    },
    {
        who: 'bay',
        line: bay(
            "If I were you, I'd go under the log!",
            'Bà mà là cháu thì bà chui dưới khúc gỗ!',
        ),
        right: t(
            '"If I were you, I\'d…" is advice, and it was good advice.',
            '"If I were you, I\'d…" là lời khuyên. Chui dưới khúc gỗ là đúng!',
        ),
        wrong: t(
            'Thorns behind the log! She said "under", on the left.',
            'Sau khúc gỗ toàn gai! Bà Bảy khuyên "under": chui dưới, ở bên trái.',
        ),
    },
    {
        who: 'lam',
        line: lam(
            "The leaves are wet! If I hadn't walked on them, I wouldn't have fallen! Take the stones!",
            'Lá ướt lắm! Cô mà không giẫm lên thì đâu có té! Đi lối đá ấy!',
        ),
        right: t(
            'She walked on the leaves and fell. On the stones you stay on your feet.',
            'Cô Lam giẫm lên lá nên đã té thật. Đi lối đá là chắc chân.',
        ),
        wrong: t(
            'Bu slides on the wet leaves, just like Ms. Lam. Take the stones, on the right.',
            'Lá ướt nên Bu trượt, y như cô Lam. Đi lối đá bên phải nhé.',
        ),
    },
];

/* As long as you talk, there is a bridge */

export const talk: readonly {
    pip: Line;
    /** In the order they lie there. */
    options: readonly [Text, Text];
    right: number;
    why: Text;
    no: Text;
}[] = [
    {
        pip: pip('Why do you need the ticket?', 'Sao bạn cần vé?'),
        options: [
            t(
                "If I don't find all the pieces, I won't know who sent them.",
                'Không tìm đủ thì mình không biết ai đã gửi chúng.',
            ),
            t('If I find the pieces, I found the tree.', ''),
        ],
        right: 0,
        why: t(
            'It can still happen: "If I don\'t find…, I won\'t know…".',
            'Chuyện còn có thể xảy ra: "If I don\'t find…, I won\'t know…".',
        ),
        no: t(
            '"I found" is over already, but the pieces are not found yet.',
            '"I found" là đã tìm thấy rồi, mà vé còn chưa tìm đủ. Hai vế không khớp.',
        ),
    },
    {
        pip: pip("And then you'll forget me.", 'Rồi bạn sẽ quên mình.'),
        options: [
            t("If you had forgotten me, I'd be sad yesterday.", ''),
            t(
                "I won't forget you. If you hadn't helped me, I would still be at the stream.",
                'Mình không quên đâu. Không có bạn giúp thì giờ mình vẫn còn ở suối.',
            ),
        ],
        right: 1,
        why: t(
            'The help is past ("hadn\'t helped"), what comes of it is now ("would still be").',
            'Giúp là chuyện đã qua: "hadn\'t helped". Kết quả là bây giờ: "would still be".',
        ),
        no: t(
            '"I\'d be" is about now, and "yesterday" is over. And who forgot whom?',
            '"I\'d be sad" nói bây giờ mà lại có "yesterday". Với lại ai quên ai?',
        ),
    },
    {
        pip: pip('You have a hundred friends!', 'Bạn có cả trăm bạn!'),
        options: [
            t(
                'If I had a hundred friends, I would still want a friend like you.',
                'Có một trăm bạn thì mình vẫn muốn có người bạn như bạn.',
            ),
            t('If I have a hundred friends, I wanted you.', ''),
        ],
        right: 0,
        why: t(
            'Only imagined: "If I had…, I would still want…".',
            'Chỉ là tưởng tượng: "If I had…, I would still want…".',
        ),
        no: t(
            'Present and past do not fit: "have" and "wanted".',
            '"Have" là hiện tại, "wanted" lại là quá khứ: hai vế không khớp.',
        ),
    },
    {
        pip: pip(
            'What if nobody visits me?',
            'Lỡ không ai tới thăm mình thì sao?',
        ),
        options: [
            t('If nobody visited you, I come yesterday.', ''),
            t(
                "If you write to me, I'll come back.",
                'Viết thư cho mình thì mình sẽ quay lại.',
            ),
        ],
        right: 1,
        why: t(
            'A promise: "If you write…, I\'ll come back."',
            'Một lời hứa cho sau này: "If you write…, I\'ll come back."',
        ),
        no: t(
            '"I come yesterday" cannot be: yesterday wants the past.',
            '"I come yesterday" là sai: "yesterday" phải đi với quá khứ.',
        ),
    },
];

export const said = {
    way: bu(
        "He didn't leave any footprints, and the bell didn't ring. So he went this way!",
        'Không có dấu chân, chuông không kêu. Vậy nó chạy lối này!',
    ),
    runs: pip(
        "If you find the tree, you'll go home! Everybody goes home!",
        'Tìm được cái cây là bạn về nhà! Ai rồi cũng về nhà!',
    ),
    stop: pip(
        "Don't come closer! Talk to me first.",
        'Đừng lại gần! Nói chuyện với mình trước đã.',
    ),
    nonsense: pip("That doesn't make sense, Bu.", 'Câu đó vô lý quá Bu.'),
    sorry: [
        pip(
            "I'm sorry. I wish I hadn't taken them.",
            'Mình xin lỗi. Ước gì mình đừng lấy.',
        ),
        bu("It's OK. Come with me?", 'Không sao. Đi với mình không?'),
    ],
    tree: tree(
        "Hello. Or goodbye. I can't decide.",
        'Xin chào. Hay tạm biệt. Ta không quyết được.',
    ),
};
export const spokenTalk = talk.map(({ options, right }): Line => ({
    who: 'bu',
    ...options[right],
}));

export const hints = {
    begin: t(
        'Pip ran away with the ticket. Everybody knows something about one way: ask, then look there yourself.',
        'Pip ôm vé chạy mất! Mỗi người biết một điều về một lối. Hỏi họ, rồi tới tận nơi mà so.',
    ),
    heard: t(
        'Now go there and look: did it happen?',
        'Giờ tới đó xem tận mắt: chuyện đó có xảy ra không?',
    ),
    first: t(
        'What does this mean? Ask the one who stands next to it first.',
        'Dấu này nói lên điều gì? Hỏi người đứng gần đó trước đã.',
    ),
    dark: t(
        'A dark hole. Maybe! But first look at the other three ways.',
        'Một cái hang tối om. Có thể lắm! Nhưng so cho xong ba lối kia đã.',
    ),
    left: t(
        'Three ways are out. One is left!',
        'Loại được ba lối rồi. Chỉ còn một lối thôi!',
    ),
    run: t(
        'Run with Shift, jump over the logs with Space. Listen at every fork!',
        'Giữ Shift để chạy, Space để nhảy qua khúc gỗ. Tới ngã rẽ thì nghe người ta gọi!',
    ),
    bridge: t(
        'Every sentence that makes sense becomes two planks. Do not be silent for too long.',
        'Mỗi câu có lý hiện ra hai tấm ván. Đừng im lặng lâu quá, ván sau lưng sẽ mờ đi.',
    ),
    fades: t(
        'Too quiet: the plank behind you fades.',
        'Im lâu quá, tấm ván sau lưng mờ đi rồi. Nói tiếp đi!',
    ),
    back: t(
        'The planks are gone, and you are back at the edge. What you have said is still true.',
        'Hết ván, Bu về lại mép vực. Các câu đã nói đúng vẫn còn nguyên ván.',
    ),
    over: t(
        'You have talked your way over!',
        'Bu qua được vực chỉ bằng lời nói!',
    ),
};
export const goals = {
    ways: (n: number) =>
        t(
            `Find the way Pip has taken · ${n}/3 are out`,
            `Tìm lối Pip đã chạy · loại ${n}/3 lối`,
        ),
    burrow: t('Go into the burrow', 'Chui vào hang đất'),
    chase: t('After Pip!', 'Đuổi theo Pip!'),
    talk: (n: number) =>
        t(`Keep talking to get over · ${n}/4`, `Nói tiếp để qua vực · ${n}/4`),
};
export const quest = t('Who has the ticket?', 'Năm mảnh vé đâu rồi?');

export const grammar = [
    {
        title: t('It can happen', 'Có thể xảy ra'),
        note: t(
            "If you turn right, you'll lose him.",
            'If + hiện tại, will + động từ.',
        ),
    },
    {
        title: t('Only imagined, now', 'Không thật, bây giờ'),
        note: t(
            "If I were you, I'd go under the log.",
            'If + quá khứ, would + động từ. Cũng dùng để khuyên.',
        ),
    },
    {
        title: t('It did not happen', 'Không thật, đã qua'),
        note: t(
            'If he had used the bridge, the bell would have rung.',
            'If + had + V3, would have + V3. Chuông không kêu, vậy nó không qua cầu.',
        ),
    },
    {
        title: t('Past, and what comes of it now', 'Đã qua, kết quả bây giờ'),
        note: t(
            "If you hadn't helped me, I would still be at the stream.",
            'Kết quả là của bây giờ thì vế sau chỉ dùng would.',
        ),
    },
];
export const ending = {
    title: t('Five pieces, one friend', 'Năm mảnh vé, một người bạn'),
    who: 'pip' as const,
    pose: 'sad' as const,
    known: [
        t(
            'Pip took the ticket, because everybody goes home in the end.',
            'Pip lấy vé vì sợ tìm được cái cây rồi thì ai cũng về nhà.',
        ),
    ],
    open: [
        t('What does the flower on the tree hide?', 'Nụ hoa trên cây giấu gì?'),
    ],
    next: t(
        'Meet the tree before the bus leaves at six.',
        'Lên gặp cái cây trước chuyến xe 6:00.',
    ),
};
