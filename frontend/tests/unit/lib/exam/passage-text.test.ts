import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { readPassage } from '@/lib/exam/passage-text';

// Read rather than imported: the image of the frontend is built without the backend.
const cases: { name: string; markdown: string; text: string }[] = JSON.parse(
    readFileSync(
        new URL(
            '../../../../../backend/src/test/resources/passage-texts.json',
            import.meta.url,
        ),
        'utf8',
    ),
);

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
