/** After chapter 2: what you can still see now. */
import { bu, choice, gap, t, tiles, type Lesson } from '../../data/lesson';

export const lesson: Lesson = {
    id: 'lesson-2',
    after: 'play-2',
    scene: {
        background: 'time-train/film-2',
        actors: [],
        bu: { x: 0.5, y: 0.97, size: 0.34 },
    },
    lines: [
        bu('Somebody has moved the suitcase.', 'Có người đã chuyển cái va li.'),
        bu('The suitcase has moved.', 'Cái va li đã bị chuyển chỗ.'),
        bu('Somebody has closed the window.', 'Có người đã đóng cửa sổ.'),
        bu('The window has closed.', 'Cửa sổ đã đóng lại.'),
        bu(
            'Somebody has already cut the bread.',
            'Có người đã cắt bánh mì rồi.',
        ),
        bu(
            'Somebody has cut the bread already.',
            'Có người đã cắt bánh mì rồi.',
        ),
        bu('Somebody has cut the bread.', 'Có người đã cắt bánh mì.'),
        bu(
            'Somebody has taken the picture of the sea.',
            'Có người đã lấy bức ảnh biển.',
        ),
        bu("I haven't found my ticket yet.", 'Cháu chưa tìm thấy vé.'),
        bu("I haven't yet found my ticket.", 'Cháu vẫn chưa tìm thấy vé.'),
        bu("I haven't found my ticket.", 'Cháu chưa tìm thấy vé.'),
        bu('How long have you worked here?', 'Chị làm ở đây bao lâu rồi?'),
    ],
    rule: {
        text: [
            'have/has + V3 nói chuyện đã xảy ra mà bây giờ còn thấy kết quả, hoặc kéo dài tới giờ.',
            'Có lúc rõ ràng trong quá khứ (yesterday, last week) thì dùng quá khứ đơn.',
        ],
        pair: [
            t("I've lost my ticket.", 'Mình mất vé rồi. (Giờ vẫn chưa có.)'),
            t(
                'I lost my ticket yesterday.',
                'Hôm qua mình mất vé. (Kể chuyện hôm qua.)',
            ),
        ],
    },
    exercises: [
        choice(
            'tt2-1',
            t(
                "It's cold in here. Somebody ___ the window.",
                'Ở đây lạnh quá. Có ai đó đã mở cửa sổ.',
            ),
            ['have opened', 'has opened', 'is open'],
            1,
            'Giờ vẫn lạnh vì cửa còn mở. “Somebody” đi với “has”: “has opened”.',
        ),
        choice(
            'tt2-2',
            t("I haven't found my ticket ___.", 'Mình vẫn chưa tìm thấy vé.'),
            ['already', 'ever', 'yet'],
            2,
            '“Chưa” ở cuối câu phủ định là “yet”. “already” là rồi, “ever” là đã từng.',
        ),
        choice(
            'tt2-3',
            t(
                'Mr. Quang has worked here ___ thirty years.',
                'Chú Quang làm ở đây đã ba mươi năm.',
            ),
            ['for', 'since', 'ago'],
            0,
            '“thirty years” là một khoảng thời gian, nên đi với “for”.',
        ),
        gap(
            'tt2-4',
            t(
                'Ms. Vy has worked here ___ March.',
                'Chị Vy làm ở đây từ tháng Ba.',
            ),
            ['since'],
            ['for', 'since', 'ago'],
            'Tháng Ba là mốc bắt đầu, nên đi với “since”.',
        ),
        choice(
            'tt2-5',
            t(
                'We ___ the train to Sand Bay yesterday.',
                'Hôm qua bọn mình đi tàu tới Sand Bay.',
            ),
            ['have taken', 'took', 'take'],
            1,
            '“yesterday” là lúc đã rõ trong quá khứ, nên dùng quá khứ đơn: “took”.',
        ),
        tiles(
            'tt2-6',
            t('Ghép câu: Bạn đã bao giờ thấy biển chưa?', 'Có một mảnh thừa.'),
            ['have', 'you', 'ever', 'seen', 'the sea'],
            'Hỏi chuyện đã từng hay chưa: “have” + V3, và V3 của “see” là “seen”.',
            { extra: ['saw'], also: [['have', 'you', 'seen', 'the sea']] },
        ),
        tiles(
            'tt2-7',
            t('Ghép câu: Mình chưa đi tàu bao giờ.', 'Có một mảnh thừa.'),
            ['I', 'have', 'never', 'taken', 'a train'],
            '“never” đứng giữa “have” và V3 “taken”.',
            {
                extra: ['taking'],
                also: [['never', 'have', 'I', 'taken', 'a train']],
            },
        ),
    ],
    words: [
        t('check', 'kiểm tra, soát'),
        t('ticket', 'vé'),
        t('already', 'rồi'),
        t('yet', 'chưa'),
        t('just', 'vừa mới'),
        t('count', 'đếm'),
        t('difference', 'chỗ khác'),
        t('get on', 'lên tàu, xe'),
    ],
};
