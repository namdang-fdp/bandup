import { describe, expect, it } from 'vitest';
import { tokensOf } from '@/features/speaking/utils/transcript';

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
            { kind: 'word', text: 'I', accuracy: 90, weak: false },
            { kind: 'word', text: 'live,', accuracy: 40, weak: true },
            { kind: 'filler', text: 'um,' },
            { kind: 'pause', seconds: 1 },
            { kind: 'word', text: 'in', accuracy: 90, weak: false },
            { kind: 'word', text: 'Đà', accuracy: null, weak: false },
            { kind: 'word', text: 'Nẵng.', accuracy: 59.9, weak: true },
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
