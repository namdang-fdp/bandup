import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';
import type { SpokenSentence } from '@/features/practice/api/listening';
import {
    markWords,
    sameIpa,
    soundToFix,
} from '@/features/practice/utils/speech';

type Word = SpokenSentence['words'][number];
/** What ai-service really answers, from the file its own tests read. */
const { result } = JSON.parse(
    readFileSync(
        resolve(
            import.meta.dirname,
            '../../../../../ai-service/tests/contract/speech-assessments.json',
        ),
        'utf8',
    ),
) as { result: SpokenSentence };

const word = (
    index: number | null,
    status: Word['status'],
    changes: Partial<Word> = {},
): Word => ({
    index,
    status,
    text: `w${index}`,
    score: 90,
    startMs: 0,
    endMs: 100,
    phonemes: [],
    ...changes,
});
const omitted = (index: number) =>
    word(index, 'OMITTED', { score: null, startMs: null, endMs: null });
const added = (text: string, startMs = 500) =>
    word(null, 'INSERTED', { text, startMs, endMs: startMs + 100 });
const marks = (words: Word[]) => markWords(words).marked.map((one) => one.mark);

it('reads the answer of the contract', () => {
    const { marked, extra } = markWords(result.words);
    expect(marked.map(({ mark }) => mark)).toEqual([
        'GOOD',
        'GOOD',
        'GOOD',
        'OMITTED',
        'GOOD',
        'MISPRONOUNCED',
    ]);
    // It was said before another word, so it did not take the place of "to".
    expect(extra.map(({ text }) => text)).toEqual(['uh']);
    expect(
        soundToFix({
            ...result,
            soundToFix: { wordIndex: 5, phonemeIndex: 0 },
        }),
    ).toMatchObject({ wordIndex: 5, ipa: 'k', heard: 'p' });
});

it('says nearly right for a right word with a low score', () => {
    expect(marks([word(0, 'CORRECT', { score: 79 })])).toEqual(['FAIR']);
    expect(marks([word(0, 'CORRECT', { score: 80 })])).toEqual(['GOOD']);
});

it('shows a word said as another one once, in whichever order it comes', () => {
    for (const pair of [
        [omitted(1), added('poster')],
        [added('poster'), omitted(1)],
    ]) {
        const { marked, extra } = markWords([
            word(0, 'CORRECT'),
            ...pair,
            word(2, 'CORRECT'),
        ]);
        expect(marked[1]).toMatchObject({
            mark: 'REPLACED',
            instead: 'poster',
            startMs: 500,
            endMs: 600,
        });
        expect(extra).toEqual([]);
    }
});

it('keeps what has no partner', () => {
    const { marked, extra } = markWords([
        omitted(0),
        added('a'),
        added('b'),
        word(1, 'CORRECT'),
        omitted(2),
        omitted(3),
        added('c'),
    ]);
    expect(marked.map(({ mark }) => mark)).toEqual([
        'REPLACED',
        'GOOD',
        'REPLACED',
        'OMITTED',
    ]);
    expect(extra.map(({ text }) => text)).toEqual(['b']);
});

it('writes sounds as the dictionary does', () => {
    expect(['ɹ', 'ɛ', 'i', 'θ', 'aɪ'].map(sameIpa)).toEqual([
        'r',
        'e',
        'iː',
        'θ',
        'aɪ',
    ]);
});

const fix = (sounds: string, phonemeIndex: number, heard: string | null) =>
    soundToFix({
        ...result,
        soundToFix: { wordIndex: 3, phonemeIndex },
        words: [
            added('uh'),
            word(3, 'MISPRONOUNCED', {
                phonemes: sounds.split(' ').map((ipa, i) => ({
                    ipa,
                    score: 10,
                    heard: i === phonemeIndex ? heard : null,
                })),
            }),
        ],
    });

it.each([
    ['θ ɪ ŋ k', 0, 't', 'th'],
    ['m ʌ n θ', 3, 't', 'th'],
    ['ð ə', 0, 'd', 'dh'],
    ['ʃ i p', 0, 's', 'sh'],
    ['ʃ i p', 1, 'ɪ', 'longI'],
    ['ʃ ɪ p', 1, 'i', 'shortI'],
    ['s i', 1, 'ɪ', 'longI'],
    ['h æ p i', 3, 'ɪ', 'other'],
    ['k oʊ s t', 2, 't', 'ending'],
    ['k oʊ s t', 0, 'p', 'other'],
    ['k oʊ s t', 1, 'ɔ', 'other'],
])('gives advice for a sound of /%s/ (%i, heard %s): %s', (...row) => {
    const [sounds, at, heard, tip] = row;
    expect(fix(sounds, at, heard)?.tip).toBe(tip);
});

it('never says that a sound was heard as itself', () => {
    expect(fix('s i', 1, 'iː')).toMatchObject({ ipa: 'iː', heard: null });
    expect(fix('h æ p i', 3, 'iː')).toMatchObject({ ipa: 'i', heard: null });
    expect(soundToFix({ ...result, soundToFix: null })).toBeNull();
});
