import { describe, expect, it } from 'vitest';
import { readPassage } from '@/lib/exam/passage-text';
import cases from '../../../../../backend/src/test/resources/passage-texts.json';

describe('the text of a passage', () => {
    // The server is tested with the same file.
    it.each(cases)('$name', ({ markdown, text }) => {
        expect(readPassage(markdown).text).toBe(text);
    });

    it('knows where paragraphs start and end', () => {
        const { text, blocks } = readPassage(
            '## A\n\nOne *two*\nthree.\n\n- four',
        );
        expect(blocks.map(({ start, end }) => text.slice(start, end))).toEqual([
            'A',
            'One two\nthree.',
            'four',
        ]);
    });
});
