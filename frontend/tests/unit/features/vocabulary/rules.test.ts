import { expect, it } from 'vitest';
import type { VocabCard } from '@/features/vocabulary/api/decks';
import {
    answerOf,
    askable,
    optionsFor,
} from '@/features/vocabulary/utils/choices';
import { parseTable } from '@/features/vocabulary/utils/paste';
import {
    isKnown,
    pickRound,
    statusOf,
    withPending,
} from '@/features/vocabulary/utils/progress';
import { playable } from '@/features/vocabulary/utils/playable';
import {
    american,
    british,
    spellings,
} from '@/features/vocabulary/utils/spellings';
import {
    clean,
    differences,
    judge,
    judgeHeard,
    plain,
} from '@/features/vocabulary/utils/text';
import { card, seen, words } from './fixtures';

const terms = (cards: VocabCard[]) => cards.map(({ term }) => term);

it.each([
    ['Commute', 'right'],
    ['  commute. ', 'right'],
    ['com\u200Bmute', 'right'],
    ['comute', 'near'],
    ['a commute', 'near'],
    ['commuet', 'near'],
    ['commutes', 'near'],
    ['comutte', 'wrong'],
    ['computer', 'wrong'],
    ['comut', 'wrong'],
    ['landfill', 'wrong'],
    ['a', 'wrong'],
])('judges %j as %s', (typed, verdict) => {
    expect(judge(typed, words()[0], words())).toBe(verdict);
});

it('ignores how quotes, spaces and accents are written', () => {
    const cards = [card("don't  look “back”", 'đừng ngoái lại')];
    expect(judge('Don’t look "back"', cards[0], cards)).toBe('right');
    expect(judge('cafe\u0301', card('café', 'quán'), [])).toBe('right');
    expect(judge('cafe', card('café', 'quán'), [])).toBe('wrong');
});

it('does not take another word for a slip', () => {
    const [adapt, adopt] = [
        card('adapt', 'thích nghi'),
        card('adopt', 'nhận nuôi'),
    ];
    expect(judge('adopt', adapt, [adapt, adopt])).toBe('wrong');
    // Too short to tell a slip from another word.
    expect(judge('bat', card('cat', 'mèo'), [])).toBe('wrong');
    expect(judge('cloth bag', card('a cloth bag', 'túi vải'), [])).toBe('near');
    expect(judge('a clot bag', card('a cloth bag', 'túi vải'), [])).toBe(
        'near',
    );
});

it('tells a word that means the same from a mistake', () => {
    const [begin, start, end] = [
        card('begin', 'Bắt đầu'),
        card('start', 'bắt đầu.'),
        card('end', 'kết thúc'),
    ];
    expect(judge('start', begin, [begin, start, end])).toBe('other');
    expect(judge('end', begin, [begin, start, end])).toBe('wrong');
});

it.each([
    ['commute', 'commute', 'right'],
    [' Commute. ', 'commute', 'right'],
    ['comute', 'commute', 'near'],
    ['commuet', 'commute', 'near'],
    ['computer', 'commute', 'wrong'],
    // The same sound, another word.
    ['for', 'four', 'wrong'],
    ['principal', 'principle', 'wrong'],
    ['don’t mind', "don't mind", 'right'],
    ['dont mind', "don't mind", 'near'],
    // Nobody hears a hyphen.
    ['well being', 'well-being', 'right'],
    ['well-known', 'well known', 'right'],
    ['wellbeing', 'well-being', 'near'],
    ['cut  down on', 'cut down on', 'right'],
    ['cut down', 'cut down on', 'wrong'],
    ['the enviroment', 'the environment', 'near'],
    ['color', 'colour', 'right'],
    ['colour', 'color', 'right'],
    ['center', 'centre', 'right'],
    ['organise', 'organize', 'right'],
    ['Organization', 'organisation', 'right'],
    ['city center', 'city centre', 'right'],
    ["neighbor's garden", 'neighbour’s garden', 'right'],
    // A slip in either spelling is one slip.
    ['centr', 'centre', 'near'],
    ['senter', 'centre', 'near'],
    // Looks British or American, and is neither.
    ['exercize', 'exercise', 'near'],
    ['advertize', 'advertise', 'near'],
    ['hour', 'hor', 'wrong'],
])('judges %j as %s when it was heard', (typed, term, verdict) => {
    const asked = card(term, 'nghĩa');
    expect(judgeHeard(typed, asked, [asked])).toBe(verdict);
});

it('does not take another word of the deck for a slip in a word that was heard', () => {
    const [adapt, adopt] = [card('adapt', 'x'), card('adopt', 'x')];
    expect(judgeHeard('adopt', adapt, [adapt])).toBe('near');
    // Even with the same meaning: only one of them was read out.
    expect(judgeHeard('adopt', adapt, [adapt, adopt])).toBe('wrong');
});

it('knows each spelling once', () => {
    const all = spellings.flat();
    expect(new Set(all).size).toBe(all.length);
    for (const [uk, us] of spellings) {
        expect(american(uk)).toBe(us);
        expect(british(us)).toBe(uk);
        expect(all.join('')).toMatch(/^[a-z]+$/);
    }
});

/** Marked letters stand in brackets. */
const marked = (typed: string, term: string) => {
    const { typed: own, term: right } = differences(typed, term);
    return [own, right].map((parts) =>
        parts.map(({ text, same }) => (same ? text : `[${text}]`)).join(''),
    );
};
it.each([
    ['comute', 'commute', 'comute', 'com[m]ute'],
    ['comutte', 'commute', 'comut[t]e', 'com[m]ute'],
    [' Seperate. ', 'separate', 'Sep[e]rate', 'sep[a]rate'],
    ['well being', 'well-being', 'well being', 'well-being'],
    ['xyz', 'cat', '[xyz]', '[cat]'],
])('marks where %j differs from %j', (typed, term, own, right) => {
    expect(marked(typed, term)).toEqual([own, right]);
});

it('reads out only what is spelled with letters', () => {
    const cards = [
        'commute',
        'well-being',
        'cut down on',
        "one's own",
        'café',
        'COVID-19',
        'and/or',
        'put off (sth)',
        '- -',
    ].map((term) => card(term, 'x'));
    expect(terms(playable(cards, 'VI_EN', 'letters'))).toEqual([
        'commute',
        'well-being',
        'cut down on',
        "one's own",
        'café',
    ]);
});

it('cleans text like the server', () => {
    expect(clean(' \uFEFFMo\u0302i\u200B ')).toBe('Môi');
    expect(clean('👩🏽\u200D💻x\u200D')).toBe('👩🏽\u200D💻x');
    expect(plain('etc.')).toBe('etc');
});

it('offers four answers that all read differently', () => {
    const cards = [
        ...words(),
        card('bank', 'ngân hàng'),
        card('bank', 'bờ sông', { id: 'c-bank-2' }),
        card('reduce', 'Cắt giảm.'),
    ];
    for (const item of cards)
        for (const direction of ['EN_VI', 'VI_EN'] as const)
            for (let i = 0; i < 20; i++) {
                const options = optionsFor(item, cards, direction)!;
                expect(options).toContain(item);
                expect(
                    new Set(options.map((o) => plain(answerOf(o, direction))))
                        .size,
                ).toBe(4);
                if (item.term === 'bank' && direction === 'EN_VI')
                    expect(
                        options.filter(({ term }) => term === 'bank'),
                    ).toEqual([item]);
                if (item.term === 'reduce' && direction === 'VI_EN')
                    expect(terms(options)).not.toContain('cut down on');
            }
});

it('asks only cards with three other answers', () => {
    const three = words().slice(0, 3);
    expect(askable(three, 'EN_VI')).toEqual([]);
    expect(optionsFor(three[0], three, 'EN_VI')).toBeNull();
    expect(askable(words(), 'EN_VI')).toHaveLength(4);
    // The fourth says the same as the first, so there are only three answers.
    const same = [...three, card('travel', 'đi lại hằng ngày')];
    expect(askable(same, 'EN_VI')).toEqual([]);
    expect(terms(askable(same, 'VI_EN'))).toEqual(['landfill', 'cut down on']);
});

it('asks forgotten cards first, then new ones, then those known for longest', () => {
    const cards = [
        seen('known lately', 'REVIEW', '2026-12-23T00:00:00Z'),
        card('new 1', 'x'),
        seen('known long ago', 'REVIEW', '2026-12-01T00:00:00Z'),
        seen('forgotten', 'RELEARNING', '2026-12-24T00:00:00Z'),
        card('new 2', 'y'),
    ];
    expect(terms(pickRound(cards, 'EN_VI'))).toEqual([
        'forgotten',
        'new 1',
        'new 2',
        'known long ago',
        'known lately',
    ]);
    expect(pickRound(cards, 'EN_VI', 2)).toHaveLength(2);
});

it('shows the last answer that still waits over what the server said', () => {
    const [item] = [card('a', 'b', {}, ['REVIEW', 'NEW'])];
    const pending = (['AGAIN', 'HARD', 'AGAIN'] as const).map(
        (rating, order) => ({
            key: `${order}`,
            deckId: 'd-1',
            order,
            answer: {
                answerId: `${order}`,
                itemId: item.id,
                direction: order < 2 ? ('EN_VI' as const) : ('VI_EN' as const),
                activity: 'FLASHCARD' as const,
                rating,
            },
        }),
    );
    expect(isKnown(item)).toBe(true);
    const [now] = withPending([item], pending);
    expect(statusOf(now, 'EN_VI')).toBe('known');
    expect(statusOf(now, 'VI_EN')).toBe('forgotten');
    expect(isKnown(now)).toBe(false);
    expect(isKnown(card('new', 'x'))).toBe(false);
});

it.each([
    ['commute', null],
    ['two words\n', null],
    ['', null],
    [
        'commute\tđi lại\r\nlandfill\tbãi rác\r\n',
        [
            ['commute', 'đi lại'],
            ['landfill', 'bãi rác'],
        ],
    ],
    [
        'a\t"một\nhai ""ba"""\n\nb\t\tthừa',
        [
            ['a', 'một hai "ba"'],
            ['b', '', 'thừa'],
        ],
    ],
    ['one\ntwo', [['one'], ['two']]],
    ['"hello" she said\tx', [['"hello" she said', 'x']]],
])('reads the table %j', (text, rows) => {
    expect(parseTable(text)).toEqual(rows);
});
