/** After chapter 4: too, enough, and a letter to somebody you do not know. */
import { choice, t, tiles, type Lesson } from '../../data/lesson';
import { builtOf } from './kit/spoken';
import { ALL } from './play-4/talk';

export const lesson: Lesson = {
    id: 'lesson-4',
    after: 'play-4',
    scene: {
        background: 'giant-market/film-4',
        actors: [{ who: 'nga', pose: 'surprised', x: 0.7, y: 1, size: 0.7 }],
        bu: { x: 0.24, y: 0.94, size: 0.32 },
    },
    lines: [
        {
            who: 'bu',
            en: "The door isn't wide enough.",
            vi: 'Cánh cửa không đủ rộng.',
        },
        ...builtOf(ALL),
    ],
    rule: {
        text: [
            'Too đứng trước tính từ. Enough đứng sau tính từ nhưng trước danh từ. Cả hai nối được với to + động từ: too heavy to carry.',
            'Thư phàn nàn: chào (Dear Sir or Madam,), vì sao viết (I am writing to complain about…), sai gì và muốn gì (Could you please…?), chào cuối (Yours faithfully,).',
        ],
        pair: [
            t("It's too small.", 'Nó nhỏ quá.'),
            t("It isn't big enough.", 'Nó không đủ to.'),
        ],
    },
    exercises: [
        choice(
            'gm4-1',
            t(
                "These shoes are ___ small. I can't walk in them.",
                'Đôi giày này nhỏ quá. Mình đi không nổi.',
            ),
            ['enough', 'too', 'too much'],
            1,
            'Trước tính từ small thì dùng too: too small.',
        ),
        choice(
            'gm4-2',
            t(
                "This bag isn't ___ for my books.",
                'Cái túi này không đủ to để đựng sách của mình.',
            ),
            ['enough big', 'big enough', 'too enough'],
            1,
            'Enough đứng sau tính từ: big enough.',
        ),
        choice(
            'gm4-3',
            t(
                "I can't buy it. I don't have ___.",
                'Mình không mua được. Mình không đủ tiền.',
            ),
            ['enough money', 'enough moneys', 'too money'],
            0,
            'Enough đứng trước danh từ, và money không có -s.',
        ),
        tiles(
            'gm4-4',
            t('Say it in English.', 'Cái hộp nặng quá, không bê nổi.'),
            ['the box', 'is', 'too heavy', 'to carry'],
            'Too + tính từ, rồi to + động từ: too heavy to carry.',
            { extra: ['enough heavy'] },
        ),
        tiles(
            'gm4-5',
            t('Ask politely.', 'Nhờ lịch sự: gửi cho tôi cái mới được không?'),
            ['could', 'you', 'please', 'send me', 'a new one'],
            'Câu nhờ lịch sự bắt đầu bằng Could you, rồi mới tới động từ send.',
            {
                also: [
                    ['could', 'you', 'send me', 'a new one', 'please'],
                    ['please', 'could', 'you', 'send me', 'a new one'],
                ],
            },
        ),
        choice(
            'gm4-6',
            t(
                'The letter begins with "Dear Sir or Madam,". How does it end?',
                'Thư mở bằng "Dear Sir or Madam," thì kết bằng câu nào?',
            ),
            ['Yours faithfully,', 'See you soon,', 'Lots of love,'],
            0,
            'Thư trang trọng, chưa biết tên người nhận, thì kết bằng Yours faithfully.',
        ),
        tiles(
            'gm4-7',
            t(
                'Put the letter in order.',
                'Bạn mua cái mũ trên mạng mà nó quá nhỏ. Xếp lá thư: chào, vì sao viết, sai thế nào, muốn gì, chào cuối.',
            ),
            [
                'Dear Sir or Madam,',
                'I bought a hat from your shop last week.',
                'But it is too small.',
                'Could you please send me a bigger one?',
                'Yours faithfully,',
            ],
            'Chào trước, kể chuyện đã xảy ra, rồi mới nhờ, và chào cuối.',
        ),
    ],
    words: [
        t('complain', 'phàn nàn'),
        t('factory', 'xưởng, nhà máy'),
        t('heavy', 'nặng'),
        t('low', 'thấp'),
        t('reach', 'với tới'),
        t('embarrassed', 'ngượng'),
        t('broken', 'hỏng, gãy'),
        t('sell', 'bán'),
    ],
};
