/** Lesson 1: must, mustn't, or up to you? */
import {
    bu,
    choice,
    gap,
    match,
    t,
    tiles,
    type Lesson,
} from '../../data/lesson';

const kinds = ['Phải', 'Cấm', 'Tuỳ'];
export const lesson: Lesson = {
    id: 'lesson-1',
    after: 'play-1',
    scene: {
        background: 'rule-island/film-2',
        actors: [{ who: 'kien', pose: 'cross', x: 0.66, y: 0.95, size: 0.56 }],
        bu: { x: 0.43, y: 0.94, size: 0.3 },
    },
    lines: [
        {
            who: 'kien',
            en: 'Umbrellas are allowed!',
            vi: 'Được mang ô mà!',
            pose: 'cross',
        },
        bu('Do I have to walk backwards?', 'Cháu có phải đi lùi không?'),
        bu('Must I walk backwards?', 'Cháu có phải đi lùi không?'),
        bu('Can I run here?', 'Ở đây cháu chạy được không?'),
        bu("You don't have to carry an umbrella.", 'Bạn không cần mang ô đâu.'),
        bu("You mustn't walk on the grass.", 'Bạn không được đi trên cỏ.'),
    ],
    rule: {
        text: [
            "“must” và “have to”: phải làm. “mustn't” và “can't”: cấm. “don't have to”: không cần, làm hay không cũng được.",
            'Sau “must”, “can” là động từ nguyên mẫu, không có “to”.',
        ],
        pair: [
            t("You mustn't run.", 'Cấm chạy.'),
            t("You don't have to run.", 'Không cần chạy, còn thời gian.'),
        ],
    },
    exercises: [
        choice(
            'ri1-1',
            t(
                'The sign says NO PHOTOS. You ___ take photos here.',
                'Biển ghi CẤM CHỤP ẢNH. Bạn không được chụp ảnh ở đây.',
            ),
            ["don't have to", "mustn't", 'must'],
            1,
            "Biển cấm: “mustn't”. Còn “don't have to” chỉ là không cần.",
        ),
        choice(
            'ri1-2',
            t(
                'Tomorrow is Sunday, so I ___ get up early. I can sleep until ten!',
                'Mai là Chủ nhật nên mình không cần dậy sớm. Ngủ tới mười giờ cũng được!',
            ),
            ['must', "mustn't", "don't have to"],
            2,
            "Không ai cấm dậy sớm, chỉ là không cần: “don't have to”.",
        ),
        choice(
            'ri1-3',
            t(
                'Hanh ___ rest today. The nurse told her.',
                'Hôm nay Hạnh phải nghỉ. Cô y tá dặn thế.',
            ),
            ['have to', 'has to', 'must to'],
            1,
            'Hạnh là một người: “has to”. Sau “must” không có “to”.',
        ),
        {
            ...choice(
                'ri1-4',
                t('Where can you run?', 'Được chạy ở đâu?'),
                ['Trên cầu', 'Trong quảng trường', 'Cả hai nơi'],
                0,
                "Nghe chữ “can” và “can't”: “can't” được nói mạnh hơn. “can run on the bridge” là được chạy trên cầu.",
            ),
            hear: {
                who: 'yen',
                en: "You can run on the bridge, but you can't run in the square.",
                vi: 'Được chạy trên cầu, nhưng không được chạy trong quảng trường.',
            },
        },
        tiles(
            'ri1-5',
            t(
                'Ask: must I wear a helmet?',
                'Mình có phải đội mũ bảo hiểm không?',
            ),
            ['do', 'I', 'have to', 'wear', 'a helmet'],
            'Câu hỏi của “have to” cần “do”, rồi tới động từ nguyên mẫu “wear”.',
            { extra: ['wearing'] },
        ),
        match(
            'ri1-6a',
            'You must be quiet.',
            'Phải, cấm, hay tuỳ?',
            kinds,
            ['Phải'],
            '“must” là bắt buộc: phải giữ yên lặng.',
        ),
        match(
            'ri1-6b',
            "You don't have to pay.",
            'Phải, cấm, hay tuỳ?',
            kinds,
            ['Tuỳ'],
            "“don't have to” không phải là cấm: không cần trả tiền, muốn trả cũng được.",
        ),
        match(
            'ri1-6c',
            "You mustn't touch it.",
            'Phải, cấm, hay tuỳ?',
            kinds,
            ['Cấm'],
            "“mustn't” là cấm: không được chạm vào.",
        ),
        match(
            'ri1-6d',
            'We have to stop here.',
            'Phải, cấm, hay tuỳ?',
            kinds,
            ['Phải'],
            '“have to” mạnh như “must”: phải dừng ở đây.',
        ),
        gap(
            'ri1-7',
            t('We ___ to follow the rules.', 'Chúng ta phải theo luật.'),
            ['have'],
            ['must', 'can', 'have'],
            'Có “to” ở sau thì là “have”. Sau “must” và “can” không có “to”.',
        ),
    ],
    words: [
        t('rule', 'luật'),
        t('follow', 'làm theo'),
        t('step', 'bước, giẫm'),
        t('whistle', 'cái còi'),
        t('ring', 'reo'),
        t('nervous', 'lo, hồi hộp'),
        t('boring', 'chán'),
        t('allowed', 'được phép'),
    ],
};
