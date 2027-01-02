/** Everything said in chapter 2, the six little words and the six lines. From the script, word for word. */
import type { Line, Text } from '../../../../data/types';
import { bu, khang, ngan, scribble, text } from '../../kit/words';

/** In the order of the lines they belong to. */
export const BULBS = [
    'so',
    'because',
    'although',
    'however',
    'order',
    'despite',
] as const;
export type BulbId = (typeof BULBS)[number];

export const bulbs: Record<
    BulbId,
    {
        /** As it stands on the bulb. */
        word: string;
        vi: string;
        /** What it does, when you have it, and when it is in the wrong place. */
        does: Text;
    }
> = {
    so: {
        word: 'so',
        vi: 'nên',
        does: text(
            '“so” stands before a result.',
            '“so” (nên) đứng trước kết quả.',
        ),
    },
    because: {
        word: 'because',
        vi: 'vì',
        does: text(
            '“because” stands before a reason: a whole sentence.',
            '“because” (vì) đứng trước lý do, là một câu đủ.',
        ),
    },
    although: {
        word: 'Although',
        vi: 'tuy, mặc dù',
        does: text(
            '“Although” goes with a whole sentence. What follows is a surprise.',
            '“Although” (tuy) đi với một câu đủ. Vế kia trái với điều mong đợi.',
        ),
    },
    however: {
        word: 'However,',
        vi: 'tuy nhiên',
        does: text(
            '“However,” begins a new sentence that goes against the one before.',
            '“However,” (tuy nhiên) mở đầu một câu mới, trái ý câu trước.',
        ),
    },
    order: {
        word: 'in order to',
        vi: 'để',
        does: text(
            '“in order to” goes with a verb. It tells what for.',
            '“in order to” (để) đi với động từ nguyên mẫu, nói mục đích.',
        ),
    },
    despite: {
        word: 'Despite',
        vi: 'bất chấp, dù có',
        does: text(
            '“Despite” goes with a noun only, not with a whole sentence.',
            '“Despite” (dù có) chỉ đi với danh từ, không đi với một câu.',
        ),
    },
};

export const wires: Record<
    BulbId,
    {
        before: string;
        after: string;
        line: Line;
        /** What this gap needs. */
        needs: Text;
        /** What the paper plays when the wrong word joins them. */
        silly: Text;
    }
> = {
    so: {
        before: 'The exam starts at eight,',
        after: 'students should arrive at half past seven.',
        line: ngan(
            'The exam starts at eight, so students should arrive at half past seven.',
            'Tám giờ thi, nên học sinh nên tới lúc bảy rưỡi.',
        ),
        needs: text(
            'Here the second half is a result: the exam is at eight.',
            'Ở đây vế sau là kết quả: tám giờ thi nên phải tới sớm.',
        ),
        silly: text(
            'The students do not know when to come: they run in circles!',
            'Học sinh không biết tới lúc nào: cứ chạy vòng tròn!',
        ),
    },
    because: {
        before: 'The library will be closed tomorrow',
        after: 'the roof is going to be repaired.',
        line: ngan(
            'The library will be closed tomorrow because the roof is going to be repaired.',
            'Mai thư viện đóng cửa vì mái sắp được sửa.',
        ),
        needs: text(
            'Here the second half is the reason why it is closed.',
            'Ở đây vế sau là lý do đóng cửa: mái sắp được sửa.',
        ),
        silly: text(
            'The roof lifts itself up and closes again!',
            'Mái nhà tự nhấc lên rồi đóng lại!',
        ),
    },
    although: {
        before: '',
        after: 'it will be very cold tomorrow, the swimming race will take place.',
        line: ngan(
            'Although it will be very cold tomorrow, the swimming race will take place.',
            'Tuy mai rất lạnh, cuộc đua bơi vẫn diễn ra.',
        ),
        needs: text(
            'Here a whole sentence follows (“it will be very cold”), and the race is a surprise.',
            'Ở đây sau chỗ trống là một câu đủ (“it will be very cold”), và lạnh mà vẫn đua bơi.',
        ),
        silly: text(
            'The swimmers wear woollen jumpers!',
            'Người bơi mặc áo len xuống nước!',
        ),
    },
    however: {
        before: 'Fifty people will apply for the job.',
        after: 'only two of them will get it.',
        line: ngan(
            'Fifty people will apply for the job. However, only two of them will get it.',
            'Năm mươi người sẽ nộp đơn. Tuy nhiên, chỉ hai người được nhận.',
        ),
        needs: text(
            'Here the first sentence has ended, with a full stop. A new one begins against it.',
            'Ở đây câu trước đã hết (có dấu chấm). Câu mới trái ý: năm mươi người, chỉ hai được nhận.',
        ),
        silly: text(
            'Fifty people push for one chair!',
            'Năm mươi người chen nhau một cái ghế!',
        ),
    },
    order: {
        before: 'Thu is practising tonight',
        after: 'do well in her interview.',
        line: ngan(
            'Thu is practising tonight in order to do well in her interview.',
            'Tối nay Thu tập để phỏng vấn tốt.',
        ),
        needs: text(
            'Here a verb follows (“do well”): it is what she practises for.',
            'Ở đây sau chỗ trống là động từ “do”: Thu tập để làm gì.',
        ),
        silly: text('Thu talks in her sleep!', 'Thu vừa ngủ vừa nói!'),
    },
    despite: {
        before: '',
        after: 'the heavy traffic, the bus to the bakery will arrive on time.',
        line: ngan(
            'Despite the heavy traffic, the bus to the bakery will arrive on time.',
            'Dù đường đông, xe tới tiệm bánh vẫn đúng giờ.',
        ),
        needs: text(
            'Here only a noun follows: “the heavy traffic”.',
            'Ở đây sau chỗ trống chỉ có danh từ: “the heavy traffic”.',
        ),
        silly: text('The bus drives backwards!', 'Xe buýt chạy lùi!'),
    },
};

export const HAUNTS = ['store', 'lobby', 'hall'] as const;
export type Haunt = (typeof HAUNTS)[number];
/** It talks to itself before it goes somewhere else. */
export const mutters: Record<Haunt, Line> = {
    store: scribble(
        "I'm going to try the old newspapers next.",
        'Lát nữa mình sẽ nếm thử báo cũ.',
    ),
    lobby: scribble(
        "Maybe I'll have a letter for dessert.",
        'Chắc mình ăn một lá thư tráng miệng.',
    ),
    hall: scribble(
        "The studio is so bright. I won't go there.",
        'Phòng thu sáng quá. Mình không vào đó đâu.',
    ),
};

export const said = {
    meet: [
        ngan(
            'Thank goodness! I read what they give me, and it makes no sense.',
            'May quá! Người ta đưa gì cô đọc nấy, mà nó vô nghĩa.',
        ),
        ngan(
            "The little words have gone: so, because, although... I can't join anything!",
            'Mấy chữ nhỏ biến đâu hết: so, because, although... Cô không nối được gì!',
        ),
        bu(
            "I'll find them. Stay here and lock the door.",
            'Em sẽ tìm. Cô ở đây, khoá cửa lại nhé.',
        ),
    ],
    story: scribble('Ooh, a story!', 'Ồ, có chuyện kể!'),
    shown: scribble(
        "Don't look at me! I'm not about anything!",
        'Đừng nhìn tôi! Tôi không nói về cái gì hết!',
    ),
    news: ngan(
        'Thu will be late because she is going to look for three things all morning.',
        'Thu sẽ trễ vì cả buổi sáng bạn ấy sẽ đi tìm ba món đồ.',
    ),
    hook: [
        bu("So it's true. She will be late.", 'Vậy là thật. Bạn ấy sẽ trễ.'),
        khang(
            "It's only true if nobody helps her. Look at our clock!",
            'Chỉ thật nếu không ai giúp thôi. Nhìn đồng hồ của đài này!',
        ),
    ],
} as const;

export const quest = text(
    'The little words of the news are gone. Without them nobody understands it.',
    'Tin mất hết chữ nối nên không ai hiểu. Tìm lại để cô Ngân đọc được!',
);
export const goals = {
    meet: text('Find Ms. Ngan in the studio', 'Gặp cô Ngân trong phòng thu'),
    bulbs: (n: number): Text =>
        text(
            `Take the bulbs while the shadow looks away · ${n}/6`,
            `Lấy đèn lúc cái bóng quay lưng · ${n}/6`,
        ),
    back: text(
        'All six! Back to Ms. Ngan in the studio',
        'Đủ sáu bóng! Về phòng thu của cô Ngân',
    ),
    wires: (n: number): Text =>
        text(
            `Put the bulbs into the six lines · ${n}/6`,
            `Lắp đèn vào sáu bản tin · ${n}/6`,
        ),
    fly: text(
        'Found three times: back to the lobby by paper plane!',
        'Lộ ba lần: bay về sảnh bằng máy bay giấy!',
    ),
    end: text('The power is back!', 'Có điện rồi!'),
};
export const words = {
    talk: text('Talk', 'Nói chuyện'),
    unscrew: text('Hold E: take the bulb', 'Giữ E: vặn bóng đèn'),
    put: text('Put a bulb in', 'Lắp đèn'),
    seen: text('It has noticed you', 'Bị lộ rồi'),
    have: text('A word for your bag', 'Lấy được một chữ'),
};
/** Why you were seen. */
export const seen = {
    looked: text(
        'It was looking around. When it stops chewing, hide behind something.',
        'Lúc đó nó đang nhìn quanh. Nghe nó ngừng nhai thì nấp ngay sau kệ hay chồng báo.',
    ),
    met: text(
        'You were right in front of it. Listen to what it says: then you know where it goes.',
        'Bạn đứng ngay trước mặt nó. Nghe nó lẩm bẩm để biết nó sắp đi đâu.',
    ),
    touched: text(
        'Too near! It felt you. Keep two steps away.',
        'Gần quá, nó thấy động! Cách nó ít nhất hai bước.',
    ),
    flown: text(
        'Three times is too much: a paper plane to the lobby. You keep your bulbs.',
        'Lộ ba lần: nó gấp máy bay giấy phóng bạn về sảnh. Đèn đã lấy vẫn còn.',
    ),
};

export const grammar = BULBS.map((id) => ({
    title: text(bulbs[id].word, `${bulbs[id].word}: ${bulbs[id].vi}`),
    note: text(
        `${bulbs[id].does.en}`,
        {
            so: 'Đứng trước kết quả. It was late, so we went home. (Trễ rồi nên bọn mình về.)',
            because:
                'Đứng trước lý do, là một câu đủ. We went home because it was late. (Về vì trễ rồi.)',
            although:
                'Đi với một câu đủ; vế kia trái với mong đợi. Although it was late, we stayed. (Tuy trễ, bọn mình vẫn ở lại.)',
            however:
                'Mở đầu một câu mới, sau dấu chấm. It was late. However, we stayed. (Trễ rồi. Tuy nhiên bọn mình ở lại.)',
            order: 'Đi với động từ nguyên mẫu, nói mục đích. We ran in order to be on time. (Bọn mình chạy để kịp giờ.)',
            despite:
                'Chỉ đi với danh từ. Despite the rain, we went out. (Dù có mưa, bọn mình vẫn ra ngoài.)',
        }[id],
    ),
}));
/** For the coordinator who makes the voices. */
export const spoken = {
    said,
    mutters,
    wires: BULBS.map((id) => wires[id].line),
};
