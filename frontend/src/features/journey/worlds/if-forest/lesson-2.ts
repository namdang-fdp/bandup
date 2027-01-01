/** What chapter 2 made you use: what is only imagined now, and wishes. */
import {
    bu,
    choice,
    gap,
    match,
    t,
    tiles,
    type Lesson,
} from '../../data/lesson';

const wishes = [
    'I wish it were warmer.',
    'I wish I had one.',
    'I wish I could.',
];

export const lesson: Lesson = {
    id: 'lesson-2',
    after: 'play-2',
    scene: {
        background: 'if-forest/film-2',
        actors: [{ who: 'colonel', pose: 'proud', x: 0.7, y: 0.97, size: 0.5 }],
        bu: { x: 0.36, y: 0.97, size: 0.33 },
    },
    lines: [
        bu(
            'If I were a goose, he would trust me.',
            'Nếu mình là ngỗng thì nó đã tin mình.',
        ),
        bu(
            'He would trust me if I were a goose.',
            'Nó sẽ tin mình nếu mình là ngỗng.',
        ),
        bu(
            'If I were taller, I could reach the lantern.',
            'Nếu mình cao hơn thì mình với tới cái đèn rồi.',
        ),
        bu(
            'I could reach the lantern if I were taller.',
            'Mình với tới cái đèn rồi, nếu mình cao hơn.',
        ),
        bu(
            'If I had wings, I could fly across the pond.',
            'Nếu mình có cánh thì mình bay qua ao được.',
        ),
        bu(
            'I could fly across the pond if I had wings.',
            'Mình bay qua ao được nếu mình có cánh.',
        ),
        bu(
            "If I were a flower, the bees wouldn't be angry.",
            'Nếu mình là bông hoa thì ong đâu có giận.',
        ),
        bu(
            "The bees wouldn't be angry if I were a flower.",
            'Ong đâu có giận nếu mình là bông hoa.',
        ),
    ],
    rule: {
        text: [
            'Tưởng tượng chuyện không có thật bây giờ: “If” + quá khứ, “would” hoặc “could”.',
            '“I wish” + quá khứ là ước cho hiện tại khác đi. Với “be”, dùng “were” cho mọi người là an toàn nhất.',
        ],
        pair: [
            t(
                "If I have time, I'll help you.",
                'Có thời gian thì mình sẽ giúp bạn. (có thể có)',
            ),
            t(
                'If I had wings, I could fly.',
                'Nếu có cánh thì mình bay được. (không có thật)',
            ),
        ],
    },
    exercises: [
        choice(
            'if2-1',
            t(
                'If I ___ wings, I could fly across the pond.',
                'Bu không có cánh. Nếu có cánh thì Bu bay qua ao được.',
            ),
            ['have', 'had', 'will have'],
            1,
            'Chuyện không thật bây giờ: lùi về quá khứ.',
        ),
        choice(
            'if2-2',
            t(
                'If I were a goose, Colonel ___ me.',
                'Nếu mình là ngỗng thì Đại Tá đã tin mình.',
            ),
            ['trusts', 'will trust', 'would trust'],
            2,
            'Tưởng tượng thì vế sau dùng “would”.',
        ),
        choice(
            'if2-3',
            t(
                'Pip: "I wish I had a light." What is true?',
                'Pip ước có cái đèn. Vậy câu nào đúng?',
            ),
            [
                'Pip has a light.',
                "Pip doesn't have a light.",
                'Pip had a light yesterday.',
            ],
            1,
            'Ước cái gì là đang không có cái đó.',
        ),
        tiles(
            'if2-4',
            t(
                'Duy is lost. What does he say?',
                'Duy đang lạc. Ghép điều Duy ước.',
            ),
            ['I wish', 'I knew', 'the way', 'home'],
            'Sau “I wish” là một câu đủ người và động từ, động từ lùi về quá khứ: “knew”.',
        ),
        tiles(
            'if2-5',
            t(
                'Give a friend some advice: the bus is better.',
                'Khuyên bạn mình đi xe buýt: nếu là bạn thì mình đi xe buýt.',
            ),
            ['If', 'I were you', "I'd", 'take the bus'],
            '“If I were you” là lời khuyên: nếu tôi là bạn.',
            { also: [["I'd", 'take the bus', 'If', 'I were you']] },
        ),
        match(
            'if2-6a',
            "I can't swim.",
            'Mình không biết bơi. Ước gì?',
            wishes,
            [wishes[2]],
            'Điều ước ngược với sự thật: “can’t” thành “could”.',
        ),
        match(
            'if2-6b',
            "It's very cold here.",
            'Ở đây lạnh quá. Ước gì?',
            wishes,
            [wishes[0]],
            'Điều ước ngược với sự thật: đang lạnh nên ước ấm hơn.',
        ),
        match(
            'if2-6c',
            "I don't have a camera.",
            'Mình không có máy ảnh. Ước gì?',
            wishes,
            [wishes[1]],
            'Điều ước ngược với sự thật: “don’t have” thành “had”. “One” là một cái máy ảnh.',
        ),
        gap(
            'if2-7',
            t(
                'I wish I ___ stay longer.',
                'Sửa câu sai ở trên: ước gì mình ở lại lâu hơn được.',
            ),
            ['could'],
            ['will', 'could', 'may'],
            'Sau “I wish”, “can” lùi thành “could”.',
            'I wish I can stay longer.',
        ),
    ],
    words: [
        t('pond', 'cái ao'),
        t('wing', 'cánh'),
        t('honey', 'mật ong'),
        t('bee', 'con ong'),
        t('goose', 'con ngỗng'),
        t('lantern', 'đèn lồng'),
        t('reach', 'với tới'),
        t('trust', 'tin'),
    ],
};
