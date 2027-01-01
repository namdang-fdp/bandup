/** The four lessons of Detective Town. Each teaches what the chapter before it made you use. */
import type { PlaceId } from '../logic/places';
import { LAN_LETTER } from './levels';
import type { Line, Scene, Task, Text } from './types';

/** A question, and in a few words why another answer does not fit. */
export type Exercise = Task & {
    why: string;
    /** What to read before answering. */
    read?: { ask: string; from: Text[] };
};

export type Lesson = {
    id: PlaceId;
    /** The chapter it follows. */
    after: PlaceId;
    scene: Scene;
    /** Sentences of that chapter. The first one is used when you have not built any. */
    lines: Line[];
    rule: {
        /** In Vietnamese, two sentences at most. */
        text: string[];
        pair: [Text, Text];
    };
    exercises: Exercise[];
    words: Text[];
};

const t = (en: string, vi: string): Text => ({ en, vi });
const bu = (en: string, vi: string): Line => ({ who: 'bu', en, vi });

const choice = (
    id: string,
    prompt: Text,
    options: string[],
    answer: number,
    why: string,
): Exercise => ({ id, type: 'choice', prompt, options, answer, why });
const gap = (
    id: string,
    prompt: Text,
    accept: string[],
    chips: string[],
    why: string,
    quote?: string,
): Exercise => ({ id, type: 'gap', prompt, accept, chips, why, quote });
const match = (
    id: string,
    start: string,
    vi: string,
    options: string[],
    answers: string[],
    why: string,
): Exercise => ({
    id,
    type: 'match',
    ask: t(vi, vi),
    start,
    options,
    answers,
    why,
});
const tiles = (
    id: string,
    prompt: Text,
    answer: string[],
    why: string,
): Exercise => ({ id, type: 'tiles', prompt, answer, why });

const BESIDE = { x: 0.34, y: 0.93, size: 0.33 };
const FACING = { x: 0.62, y: 0.95, size: 0.66 };

const first: Lesson = {
    id: 'lesson-1',
    after: 'play-1',
    scene: {
        background: 'room',
        actors: [],
        bu: { x: 0.5, y: 0.9, size: 0.34 },
    },
    lines: [
        bu(
            'I called you, but we were cut off.',
            'Mình đã gọi, nhưng bị ngắt máy giữa chừng.',
        ),
    ],
    rule: {
        text: [
            'Viết cho cửa hàng hay cơ quan thì dùng câu trang trọng: “I would like to…”, “Could you…?”.',
            'Nhắn cho bạn bè thì thân mật: “Hey”, câu ngắn, viết tắt thoải mái.',
        ],
        pair: [
            t(
                'I would like to report a missing parcel.',
                'Tôi muốn báo mất một gói hàng.',
            ),
            t("Hey, my parcel's gone!", 'Ê, gói hàng của mình mất rồi!'),
        ],
    },
    exercises: [
        choice(
            'l1-1',
            t(
                'The ___ is very weak because of the storm.',
                'Sóng rất yếu vì cơn bão.',
            ),
            ['image', 'signal', 'message'],
            1,
            'Bão làm yếu sóng điện thoại. “image” là hình, “message” là tin nhắn.',
        ),
        choice(
            'l1-2',
            t(
                "Please don't ___. Stay on the line while I check your order.",
                'Đừng cúp máy. Giữ máy trong lúc tôi kiểm tra đơn của bạn.',
            ),
            ['print out', 'log on', 'hang up'],
            2,
            '“Stay on the line” là giữ máy. “print out” là in ra, “log on” là đăng nhập.',
        ),
        choice(
            'l1-3',
            t(
                'You text a friend. Which message sounds right?',
                'Bạn nhắn cho một người bạn. Tin nào hợp?',
            ),
            [
                "Hey, my parcel's gone!",
                'I would like to report a missing parcel.',
                'Could you please investigate this matter?',
            ],
            0,
            'Với bạn bè thì nói thân mật. Hai câu kia trang trọng, để viết cho cửa hàng hay cơ quan.',
        ),
        match(
            'l1-4',
            'I would like to…',
            'Tôi muốn báo mất một gói hàng.',
            [
                'reporting a missing parcel.',
                'reported a missing parcel.',
                'report a missing parcel.',
            ],
            ['report a missing parcel.'],
            'Sau “would like to” là động từ nguyên mẫu.',
        ),
        gap(
            'l1-5',
            t(
                "I can't talk now. I'll ___ you back in ten minutes.",
                'Giờ tôi không nói chuyện được. Mười phút nữa tôi sẽ gọi lại cho bạn.',
            ),
            ['call', 'phone', 'ring', 'text', 'message', 'email', 'write'],
            ['cut', 'call', 'hang'],
            'Cần từ nghĩa là “gọi”, đi với “back” thành “gọi lại”.',
        ),
        tiles(
            'l1-6',
            t(
                'Ask the shop politely for a bigger picture.',
                'Lịch sự nhờ cửa hàng gửi tấm hình lớn hơn.',
            ),
            ['Could you', 'send me', 'a bigger image,', 'please?'],
            'Bắt đầu bằng “Could you”, rồi tới động từ, rồi ai nhận và nhận gì.',
        ),
        tiles(
            'l1-7',
            t(
                'Tell the shop why you are calling again.',
                'Nói với cửa hàng vì sao bạn gọi lại.',
            ),
            ['We were', 'cut off,', 'so I am', 'calling you back.'],
            'Nói chuyện gì đã xảy ra trước, rồi mới tới “so”.',
        ),
    ],
    words: [
        t('contact', 'liên hệ'),
        t('signal', 'sóng điện thoại'),
        t('message', 'tin nhắn'),
        t('hang up', 'cúp máy'),
        t('cut off', 'ngắt giữa chừng'),
        t('call back', 'gọi lại'),
        t('report', 'báo, trình báo'),
        t('formal', 'trang trọng'),
    ],
};

const second: Lesson = {
    id: 'lesson-2',
    after: 'play-2',
    scene: {
        background: 'shop',
        actors: [{ who: 'nam', pose: 'calm', ...FACING }],
        bu: BESIDE,
    },
    // What Bu asks Nam. The chapter keeps the ones you built, in these words.
    lines: [
        bu(
            'Could you tell me where you went after that?',
            'Anh cho mình biết sau đó anh đi đâu được không?',
        ),
        bu('What time did you arrive?', 'Anh tới lúc mấy giờ?'),
        bu('Did you ring the bell?', 'Anh có bấm chuông không?'),
        bu(
            "You left the parcel at the door, didn't you?",
            'Anh để gói hàng ở cửa, đúng không?',
        ),
        bu("It wasn't open, was it?", 'Gói hàng không bị mở, phải không?'),
        bu(
            "You haven't told me everything, have you?",
            'Anh chưa kể hết với mình, đúng không?',
        ),
    ],
    rule: {
        text: [
            'Hỏi thẳng thì đảo trợ động từ, hỏi lịch sự với “Could you tell me” thì không đảo, còn câu hỏi đuôi thì ngược dấu với vế trước.',
            'Để tả thêm: who chỉ người, which chỉ vật, that dùng cho cả hai, where chỉ nơi chốn, whose chỉ sở hữu.',
        ],
        pair: [
            t('Where were you?', 'Bạn đã ở đâu?'),
            t(
                'Could you tell me where you were?',
                'Bạn cho mình biết bạn đã ở đâu được không?',
            ),
        ],
    },
    exercises: [
        choice(
            'l2-1',
            t(
                'What time ___ work, Mr. Tu?',
                'Chú Tư ơi, chú bắt đầu làm việc lúc mấy giờ?',
            ),
            ['you started', 'did you start', 'did you started'],
            1,
            'Hỏi về quá khứ: “did” đứng trước chủ ngữ, động từ giữ nguyên mẫu.',
        ),
        choice(
            'l2-2',
            t(
                'Ms. Hoa, you heard a motorbike, ___?',
                'Cô Hoa, cô nghe thấy tiếng xe máy, đúng không?',
            ),
            ["didn't you", "don't you", "weren't you"],
            0,
            '“heard” là quá khứ đơn, nên đuôi phải dùng trợ động từ của quá khứ đơn.',
        ),
        match(
            'l2-3',
            'Ms. Hoa is the neighbour…',
            'Cô Hoa là người hàng xóm có chiếc ô hồng.',
            [
                'who umbrella is magenta.',
                'which umbrella is magenta.',
                'whose umbrella is magenta.',
            ],
            ['whose umbrella is magenta.'],
            'Chiếc ô là của cô Hoa, nên cần từ chỉ sở hữu.',
        ),
        match(
            'l2-4',
            'This is the booth…',
            'Đây là cái chốt nơi chú Tư làm việc mỗi tối.',
            [
                'where he works every night.',
                'which he works every night.',
                'who he works every night.',
            ],
            ['where he works every night.'],
            'Chú Tư làm việc ở trong chốt, nên cần từ chỉ nơi chốn.',
        ),
        gap(
            'l2-5',
            t(
                'Nam is the driver ___ brought the parcel.',
                'Nam là tài xế đã mang gói hàng tới.',
            ),
            ['who', 'that'],
            ['which', 'who', 'whose'],
            '“driver” là người, và chính người đó làm việc “brought”.',
        ),
        tiles(
            'l2-6',
            t(
                'Politely ask where somebody was at eight.',
                'Lịch sự hỏi một người đã ở đâu lúc tám giờ.',
            ),
            ['Could you tell me', 'where', 'you', 'were', 'at eight?'],
            'Sau “Could you tell me where” thì không đảo ngữ nữa.',
        ),
        tiles(
            'l2-7',
            t(
                'Who is Mr. Tu? Say what he does.',
                'Chú Tư là ai? Tả chú bằng việc chú làm.',
            ),
            ['The person', 'who', 'looks after', 'the gate', 'is Mr. Tu.'],
            '“who” và việc người đó làm đứng ngay sau “The person”, rồi mới tới “is” và tên.',
        ),
    ],
    words: [
        t('customer', 'khách hàng'),
        t('deliver', 'giao hàng'),
        t('suspect', 'nghi phạm'),
        t('neighbour', 'hàng xóm'),
        t('guard', 'bảo vệ'),
        t('look after', 'trông coi'),
        t('visitor', 'khách tới thăm'),
        t('hurry', 'vội, làm nhanh'),
    ],
};

const third: Lesson = {
    id: 'lesson-3',
    after: 'play-3',
    scene: {
        background: 'hall',
        actors: [{ who: 'hoa', pose: 'chatty', ...FACING }],
        bu: BESIDE,
    },
    lines: [
        {
            who: 'hoa',
            pose: 'wary',
            en: 'What time do you go to bed, Bu?',
            vi: 'Bu ơi, mấy giờ cháu đi ngủ?',
        },
    ],
    rule: {
        text: [
            'Kể lại lời người khác thì động từ lùi một thì: “left” thành “had left”, “will” thành “would”.',
            'Kể lại câu hỏi thì hết đảo ngữ (câu Yes/No thêm “if”), còn lời nhờ thì dùng “asked” hoặc “told” ai đó “(not) to” làm gì.',
        ],
        pair: [
            t('What time do you go to bed?', 'Mấy giờ cháu đi ngủ?'),
            t(
                'She asked me what time I went to bed.',
                'Cô ấy hỏi mình mấy giờ đi ngủ.',
            ),
        ],
    },
    exercises: [
        choice(
            'l3-1',
            t(
                'Ms. Hoa ___ me she hated the rain.',
                'Cô Hoa bảo mình là cô ghét mưa.',
            ),
            ['said', 'told', 'spoke'],
            1,
            'Ngay sau chỗ trống là người nghe (“me”). “said” và “spoke” phải có “to” mới đi với người nghe.',
        ),
        gap(
            'l3-2',
            t(
                'Nam said that he ___ the parcel at the door.',
                'Nam nói anh đã để gói hàng ở cửa.',
            ),
            // Also good English: the past simple may stay as it is.
            ['had left', 'left'],
            ['was left', 'had left', 'is leaving'],
            '“left” là quá khứ đơn, kể lại thì lùi thành had + V3.',
            'I left the parcel at the door.',
        ),
        gap(
            'l3-3',
            t(
                'On Monday Mr. Tu said he ___ help me the next day.',
                'Hôm thứ Hai chú Tư nói hôm sau chú sẽ giúp mình.',
            ),
            ['would', 'was going to'],
            ['would', 'was', 'has'],
            '“will” lùi một thì, và động từ “help” ngay sau vẫn để nguyên mẫu.',
            'I will help you tomorrow.',
        ),
        match(
            'l3-4',
            '“Where were you?” → I asked her…',
            'Mình hỏi cô ấy lúc đó cô ở đâu.',
            ['where had she been.', 'where was she.', 'where she had been.'],
            ['where she had been.'],
            'Kể lại câu hỏi thì chủ ngữ đứng trước động từ.',
        ),
        gap(
            'l3-5',
            t('She asked me ___ anyone.', 'Cô ấy nhờ mình đừng nói với ai.'),
            ['not to tell', 'to not tell'],
            ["don't tell", 'not telling', 'not to tell'],
            'Kể lại lời nhờ “đừng làm” thì dùng “not to” + động từ nguyên mẫu.',
            "Please don't tell anyone.",
        ),
        tiles(
            'l3-6',
            t(
                'Report this: “Did you see the parcel?”',
                'Kể lại câu hỏi: “Cô có thấy gói hàng không?”',
            ),
            ['I asked her', 'if', 'she', 'had seen', 'the parcel.'],
            'Câu hỏi Yes/No: “if” rồi tới chủ ngữ, rồi động từ lùi thì.',
        ),
        {
            ...tiles(
                'l3-7',
                t(
                    'Promise Lan: you will check the noise and contact her tomorrow.',
                    'Trả lời Lan: chú sẽ điều tra tiếng ồn và báo lại vào ngày mai.',
                ),
                [
                    'I will',
                    'investigate the noise',
                    'and report back',
                    'to you',
                    'tomorrow.',
                ],
                'Hứa thì dùng “will” + động từ: điều tra trước, rồi mới báo lại (“report back to” + người nghe).',
            ),
            read: {
                ask: 'Lan gửi thư khiếu nại cho chú Tư. Giúp chú trả lời.',
                from: LAN_LETTER,
            },
        },
    ],
    words: [
        t('rumour', 'tin đồn'),
        t('claim', 'khẳng định, cho là'),
        t('deny', 'phủ nhận'),
        t('doubt', 'nghi ngờ'),
        t('pretend', 'giả vờ'),
        t('complain', 'phàn nàn, khiếu nại'),
        t('refuse', 'từ chối'),
        t('investigate', 'điều tra'),
    ],
};

// The boss comes after this one: nothing here may say who took the parcel, or why.
const fourth: Lesson = {
    id: 'lesson-4',
    after: 'play-4',
    scene: {
        background: 'cork',
        actors: [],
        bu: { x: 0.24, y: 0.97, size: 0.34 },
    },
    lines: [
        bu('They might have had an accident.', 'Có thể họ đã gặp một sự cố.'),
    ],
    rule: {
        text: [
            'Đoán chuyện đã qua: must have + V3 là gần như chắc đã xảy ra, can’t have + V3 là không thể đã xảy ra.',
            'might have + V3 là có thể, nhưng chưa chắc.',
        ],
        pair: [
            t('He must have seen it.', 'Chắc hẳn anh ấy đã thấy nó.'),
            t("He can't have seen it.", 'Anh ấy không thể đã thấy nó.'),
        ],
    },
    exercises: [
        choice(
            'l4-1',
            t(
                'The whole street is wet. It ___ rained.',
                'Cả con phố đều ướt. Hẳn là trời đã mưa.',
            ),
            ["can't have", 'must had', 'must have'],
            2,
            'Đường ướt là bằng chứng trời đã mưa, và sau “must” luôn là “have”.',
        ),
        choice(
            'l4-2',
            t(
                'Linh was in Hue all day. She ___ been on our street.',
                'Linh ở Huế cả ngày. Cô ấy không thể đã có mặt ở phố mình.',
            ),
            ["can't have", 'must have', "can't has"],
            0,
            'Linh ở xa cả ngày nên chuyện đó không thể xảy ra. Sau “can’t” luôn là “have”.',
        ),
        match(
            'l4-3',
            'The parcel was here at 8:05 and now it is gone. Somebody…',
            'Lúc 8:05 gói hàng còn ở đây, giờ thì mất. Chắc hẳn có người đã lấy nó.',
            ['must take it.', 'must have taken it.', 'must have took it.'],
            ['must have taken it.'],
            'Chuyện đã xảy ra rồi: must have + V3 của “take”.',
        ),
        gap(
            'l4-4',
            t(
                "I'm not sure. He ___ have missed the bus.",
                'Mình không chắc. Có thể anh ấy đã lỡ xe buýt.',
            ),
            ['might', 'may', 'could'],
            ['must', "can't", 'might'],
            '“I’m not sure” là chưa chắc, nên đừng dùng từ chỉ sự chắc chắn.',
        ),
        gap(
            'l4-5',
            t(
                'The lights are on. Somebody must have ___ them on.',
                'Đèn đang sáng. Chắc hẳn có người đã bật.',
            ),
            ['turned', 'switched', 'put', 'left'],
            ['turn', 'turned', 'turning'],
            'Sau “must have” là V3.',
        ),
        tiles(
            'l4-6',
            t(
                'A box has no legs. What do you conclude?',
                'Cái hộp đâu có chân. Bạn kết luận gì?',
            ),
            ['The box', "can't", 'have', 'walked away', 'on its own.'],
            'Thứ tự là: chủ ngữ + can’t + have + V3.',
        ),
        choice(
            'l4-7',
            t(
                'Why is the parcel gone? You have an idea, but you are not sure.',
                'Vì sao gói hàng biến mất? Bạn có một ý, nhưng chưa chắc.',
            ),
            [
                'Somebody must have moved it.',
                "Somebody can't have moved it.",
                'Somebody might have moved it.',
            ],
            2,
            'Chưa chắc thì dùng “might have” + V3. “must have” là gần như chắc, “can’t have” là không thể.',
        ),
    ],
    words: [
        t('clue', 'manh mối'),
        t('theory', 'giả thuyết'),
        t('conclude', 'kết luận'),
        t('fit', 'khớp'),
        t('accident', 'tai nạn, sự cố'),
        t('speak up', 'nói to lên'),
        t('careful', 'cẩn thận'),
        t('on time', 'đúng giờ'),
    ],
};

export const LESSONS = [first, second, third, fourth] as const;
