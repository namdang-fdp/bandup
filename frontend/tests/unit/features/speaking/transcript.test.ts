import { describe, expect, it } from 'vitest';
import {
    clearlyNot,
    segmentsOf,
    tokensOf,
} from '@/features/speaking/utils/transcript';
import { answer } from './fixtures';

const word = (
    text: string,
    offsetMs: number,
    accuracy: number | null = 90,
) => ({
    text,
    offsetMs,
    durationMs: 300,
    accuracy,
});

describe('what was said', () => {
    it('keeps the capitals of the sentence and marks what is unclear', () => {
        const tokens = tokensOf([
            {
                text: 'I live, um, in Đà Nẵng.',
                offsetMs: 0,
                durationMs: 3000,
                words: [
                    word('i', 0),
                    word('live', 350, 40),
                    word('um', 700),
                    word('in', 2400),
                    word('đà', 2750, null),
                    word('nẵng', 3100, 59.9),
                ],
            },
        ]);
        expect(tokens).toEqual([
            {
                kind: 'word',
                text: 'I',
                accuracy: 90,
                weak: false,
                at: 0,
                length: 0.3,
            },
            {
                kind: 'word',
                text: 'live,',
                accuracy: 40,
                weak: true,
                at: 0.35,
                length: 0.3,
            },
            { kind: 'filler', text: 'um,' },
            { kind: 'pause', seconds: 1 },
            {
                kind: 'word',
                text: 'in',
                accuracy: 90,
                weak: false,
                at: 2.4,
                length: 0.3,
            },
            {
                kind: 'word',
                text: 'Đà',
                accuracy: null,
                weak: false,
                at: 2.75,
                length: 0.3,
            },
            {
                kind: 'word',
                text: 'Nẵng.',
                accuracy: 59.9,
                weak: true,
                at: 3.1,
                length: 0.3,
            },
        ]);
    });

    it('uses the single words when the sentence was written in another way', () => {
        const tokens = tokensOf([
            {
                text: 'In 2020.',
                offsetMs: 0,
                durationMs: 1000,
                words: [
                    word('in', 0),
                    word('twenty', 300),
                    word('twenty', 600),
                ],
            },
        ]);
        expect(tokens.map((token) => 'text' in token && token.text)).toEqual([
            'in',
            'twenty',
            'twenty',
        ]);
    });

    it('counts a pause between two sentences, and exactly one second is none', () => {
        const phrase = (offsetMs: number) => ({
            text: 'Yes.',
            offsetMs,
            durationMs: 300,
            words: [word('yes', offsetMs)],
        });
        const kinds = (gap: number) =>
            tokensOf([phrase(0), phrase(300 + gap)]).map(({ kind }) => kind);
        expect(kinds(1000)).toEqual(['word', 'word']);
        expect(kinds(3400)).toEqual(['word', 'pause', 'word']);
        expect(tokensOf([])).toEqual([]);
    });
});

it('finds where a word was said the least clearly', () => {
    const said = (accuracy: number, offsetMs: number) => [
        {
            text: 'Live.',
            offsetMs,
            durationMs: 300,
            words: [word('Live', offsetMs, accuracy)],
        },
    ];
    const answers = [
        answer({ phrases: said(55, 0), recordingUrl: '/1.mp3' }),
        answer({ phrases: said(20, 1500), recordingUrl: '/2.mp3' }),
        // It cannot be heard any more.
        answer({ phrases: said(10, 0), recordingUrl: null }),
        answer({ phrases: null }),
    ];
    expect(clearlyNot(answers, 'live')).toEqual({
        url: '/2.mp3',
        at: 1.5,
        length: 0.3,
    });
    expect(clearlyNot(answers, 'here')).toBeUndefined();
});

describe('quotes in what was said', () => {
    const tokens = tokensOf([
        {
            text: 'I live, um, in a city. I live there.',
            offsetMs: 0,
            durationMs: 5000,
            words: [
                'i',
                'live',
                'um',
                'in',
                'a',
                'city',
                'i',
                'live',
                'there',
            ].map((text, i) => word(text, i * 350 + (i > 3 ? 2000 : 0))),
        },
    ]);
    const marked = (quotes: string[]) =>
        segmentsOf(tokens, quotes)
            .filter(({ quote }) => quote !== undefined)
            .map(({ quote, tokens }) => [
                quote,
                tokens
                    .map((token) => ('text' in token ? token.text : '…'))
                    .join(' '),
            ]);

    it('finds them over capitals, commas and pauses', () => {
        expect(marked(['i live um in a'])).toEqual([[0, 'I live, um, in … a']]);
    });

    it('keeps every word once, whatever is marked', () => {
        const all = segmentsOf(tokens, ['a city.', 'I live']).flatMap(
            ({ tokens }) => tokens,
        );
        expect(all).toEqual(tokens);
    });

    it('gives two equal quotes two places, and leaves out what is not there', () => {
        expect(
            marked(['I live', 'I live', 'I live', 'in Paris', '...']),
        ).toEqual([
            [0, 'I live,'],
            [1, 'I live'],
        ]);
    });
});
