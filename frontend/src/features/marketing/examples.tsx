/**
 * Sample sentences, the same in both interface languages: English with a Vietnamese translation.
 * A plain mark shows a Vietnamese word or the English that filled it; `up` shows what makes the sentence a level better.
 */
const up = (text: string) => <mark className="up">{text}</mark>;

export const draft = (
    <>
        I usually bring <mark lang="vi">túi vải</mark> to the market.
    </>
);

export const levels = [
    {
        key: 'b1',
        level: 'B1',
        from: '4.0',
        to: '5.5',
        en: (
            <>
                I usually bring <mark>a cloth bag</mark> to the market.
            </>
        ),
        vi: 'Mình thường mang túi vải đi chợ.',
    },
    {
        key: 'b2',
        level: 'B2',
        from: '6.0',
        to: '8.0',
        en: (
            <>
                I usually bring a cloth bag to {up('cut down on')} single-use
                plastic.
            </>
        ),
        vi: 'Mình thường mang túi vải để hạn chế đồ nhựa dùng một lần.',
    },
    {
        key: 'c1',
        level: 'C1',
        from: '8.5',
        to: '10',
        en: (
            <>
                I’ve {up('got into the habit of')} carrying a cloth bag, which
                keeps a lot of plastic out of the bin.
            </>
        ),
        vi: 'Mình quen mang theo túi vải rồi, nhờ vậy đỡ vứt đi rất nhiều đồ nhựa.',
    },
] as const;

export const weekend = {
    question: 'What do you usually do at the weekend?',
    samples: [
        {
            key: 'b2',
            level: 'B2',
            en: (
                <>
                    I usually {up('catch up on sleep')}, then meet a friend for
                    coffee.
                </>
            ),
            vi: 'Mình thường ngủ bù, rồi đi cà phê với bạn.',
        },
        {
            key: 'c1',
            level: 'C1',
            en: (
                <>
                    Weekends are when I catch up on sleep, though I try to{' '}
                    {up('squeeze in')} a coffee with a friend.
                </>
            ),
            vi: 'Cuối tuần là lúc mình ngủ bù, nhưng vẫn cố tranh thủ đi cà phê với bạn.',
        },
    ],
} as const;
