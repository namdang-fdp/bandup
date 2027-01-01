/** The lines outside the fourteen places: the opening comic and the ending. */
import { CONFESSION } from './culprit';
import type { BuMood, Line, Suspect } from './types';

type Frame = {
    background: string;
    bu?: [number, number, number];
    lines: Line[];
};

export const FRAMES: Frame[] = [
    {
        background: 'room',
        bu: [0.5, 0.9, 0.38],
        lines: [
            {
                who: 'app',
                en: 'Your parcel has been delivered. 8:05 p.m.',
                vi: 'Gói hàng của bạn đã được giao. 20:05.',
            },
            {
                who: 'bu',
                bu: 'celebrate',
                en: "It's here! My birthday present is here!",
                vi: 'Tới rồi! Quà sinh nhật của mình tới rồi!',
            },
        ],
    },
    {
        background: 'doorstep',
        bu: [0.5, 0.94, 0.34],
        lines: [
            {
                who: 'bu',
                bu: 'confused',
                en: 'But... where is it?',
                vi: 'Nhưng... nó đâu rồi?',
            },
        ],
    },
    {
        background: 'footprint',
        bu: [0.34, 0.97, 0.3],
        lines: [
            {
                who: 'bu',
                bu: 'surprise',
                en: 'Somebody was here before me.',
                vi: 'Có người đã ở đây trước mình.',
            },
        ],
    },
    {
        background: 'silhouettes',
        bu: [0.5, 0.99, 0.28],
        lines: [
            {
                who: 'bu',
                bu: 'think',
                en: "One of them isn't telling the truth. Will you help me work it out?",
                vi: 'Một người trong số họ không nói thật. Bạn giúp mình tìm ra nhé?',
            },
        ],
    },
];

export type Act = 'confession' | 'dark' | 'party' | 'box' | 'ticket' | 'after';

const line = (who: Line['who'], en: string, vi: string, bu?: BuMood): Line => ({
    who,
    en,
    vi,
    bu,
});

export const ending = (
    culprit: Suspect,
): Record<Exclude<Act, 'dark' | 'after'>, { lines: Line[]; next: Act }> => ({
    confession: {
        lines: [
            ...CONFESSION[culprit],
            line(
                'bu',
                'You could have just told me!',
                'Cứ nói với mình là được mà!',
                'hold',
            ),
            line(
                'narrator',
                'Then all the lights go out.',
                'Rồi đèn tắt phụt.',
            ),
        ],
        next: 'dark',
    },
    party: {
        lines: [
            line(
                'hoa',
                'SURPRISE! Happy birthday, Bu!',
                'BẤT NGỜ CHƯA! Chúc mừng sinh nhật, Bu!',
                'celebrate',
            ),
            line(
                'fox',
                'The theatre is mine. The note was mine too. A party needs a little mystery.',
                'Nhà hát là của ta. Mẩu giấy cũng của ta. Tiệc thì phải có chút bí ẩn chứ.',
                'happy',
            ),
            line(
                'bu',
                'So that was the phone call... You did all this for me?',
                'Thì ra cuộc gọi là vì chuyện này... Mọi người làm tất cả vì mình à?',
                'surprise',
            ),
        ],
        next: 'box',
    },
    box: {
        lines: [
            line(
                'bu',
                'My detective hat! But the box is still heavy...',
                'Mũ thám tử của mình! Nhưng hộp vẫn còn nặng...',
                'proud',
            ),
        ],
        next: 'ticket',
    },
    ticket: {
        lines: [
            line(
                'bu',
                "I didn't order this.",
                'Mình không đặt món này.',
                'confused',
            ),
            line('nam', "I didn't put it there.", 'Mình không bỏ nó vào.'),
            line('bu', 'Then who did?', 'Vậy là ai?', 'think'),
        ],
        next: 'after',
    },
});
