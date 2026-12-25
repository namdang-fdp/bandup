import { expect, it } from 'vitest';
import {
    endWord,
    normalize,
    spread,
    wordsOf,
} from '@/features/practice/utils/words';

const same = (one: string, other: string) =>
    normalize(one) === normalize(other);

// The examples of AnswerMatchPolicyTest.java and DictationPolicyTest.java.
it.each([
    ['the library', ' The  Library '],
    ['1000', '1,000'],
    ['cooperate', 'co-operate'],
    ['dont know', "Don't know!"],
    ['10.30', '10:30'],
    ['10:30 am', '10.30 a.m.'],
    ['20', '£20'],
    ['café', 'cafe'],
    ['cafe', 'CAFÉ'],
    ["I can't, sorry!", 'i can’t sorry'],
])('reads %s like %s', (one, other) => expect(same(one, other)).toBe(true));

it.each([
    ['35', '3.5'],
    ['5', '.5'],
    ['library', 'libary'],
    ['library', 'the library'],
])('tells %s from %s', (one, other) => expect(same(one, other)).toBe(false));

it('finds the words like the server', () => {
    expect(normalize('?!')).toBe('');
    expect(
        wordsOf(
            'My brother takes a bus to the old library every day after his class.',
        ),
    ).toHaveLength(14);
    expect(wordsOf('A well-known café – really.')).toEqual([
        'A',
        'well',
        'known',
        'café',
        'really.',
    ]);
    expect(wordsOf(' \n - \n')).toEqual([]);
    expect(wordsOf('Go\u00a0home\u202fnow')).toHaveLength(3);
});

const words = ['It’s', 'important', 'to', 'clean', 'it'];
const boxes = (typed: string[] = Array(5).fill(''), fixed: number[] = []) => ({
    words,
    typed,
    fixed: new Set(fixed),
});

it('puts a pasted sentence in its boxes, with or without the given words', () => {
    const whole = ['its', 'important', 'to', 'clean', 'it'];
    expect(spread(boxes(), 3, 'its important to clean it').typed).toEqual(
        whole,
    );
    // Misheard words that are given do not push the others out of place.
    expect(
        spread(boxes(undefined, [1]), 0, 'its imported to clean it'),
    ).toEqual({ typed: ['its', '', 'to', 'clean', 'it'], at: 4 });
    expect(spread(boxes(undefined, [1, 3]), 0, 'its to it').typed).toEqual([
        'its',
        '',
        'to',
        '',
        'it',
    ]);
    expect(spread(boxes(undefined, [1]), 0, 'its important too').typed).toEqual(
        ['its', '', 'too', '', ''],
    );
    expect(spread(boxes(), 3, 'clean it now').typed).toEqual([
        '',
        '',
        '',
        'clean',
        'it',
    ]);
});

it('goes on after a space, keeping what the other boxes hold', () => {
    const typed = ['its', 'important', '', '', ''];
    expect(endWord(boxes(typed), 0, 'it s')).toEqual({ typed, at: 1 });
    expect(endWord(boxes(typed, [3]), 2, 'to ').at).toBe(4);
    // A word nobody caught may be skipped, but a stray hyphen skips nothing.
    expect(endWord(boxes(typed), 2, ' ').at).toBe(3);
    expect(endWord(boxes(typed), 2, '-')).toEqual({ typed, at: 2 });
    expect(endWord(boxes(typed), 4, 'it ').at).toBe(4);
    // A phone writes a word and its space at once.
    expect(spread(boxes(typed), 2, 'to ')).toEqual({
        typed: ['its', 'important', 'to', '', ''],
        at: 3,
    });
});

it('takes a given word that is typed all the same for what it is', () => {
    const typed = Array(5).fill('');
    expect(endWord(boxes(typed, [0, 1]), 2, 'its ')).toEqual({ typed, at: 2 });
    expect(endWord(boxes(typed, [0, 1]), 2, 'important ').at).toBe(2);
    expect(endWord(boxes(typed, [0, 1]), 2, 'two ').at).toBe(3);
    expect(endWord(boxes(typed, [0]), 3, 'its ').at).toBe(4);
});
