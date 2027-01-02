import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { importSchema } from '@/features/content/schemas/test';
import { toImportIssues } from '@/lib/ai-answer';

const bruno = readFileSync(
    new URL('../../../../../bruno/content/Import test.bru', import.meta.url),
    'utf8',
);
const sample = () =>
    JSON.parse(bruno.match(/body:json \{\n([\s\S]*?)\n\}\n/)![1]);

function issues(change: (test: ReturnType<typeof sample>) => void) {
    const test = sample();
    change(test);
    const result = importSchema.safeParse(test);
    return result.success ? [] : toImportIssues(result.error, test);
}
const question = (test: ReturnType<typeof sample>) =>
    test.sections[0].groups[0].questions[0];

it('accepts the example of the API collection', () => {
    expect(importSchema.parse(sample())).toMatchObject({
        title: 'Imported reading practice',
        sections: [{ partCode: 'READING_PASSAGE_1' }],
    });
});

it('keeps the book and the topic of a part', () => {
    const test = sample();
    Object.assign(test, { book: 'Cambridge IELTS 14', bookTest: 2 });
    test.sections[0].topic = 'NATURE';
    expect(importSchema.parse(test)).toMatchObject({
        book: 'Cambridge IELTS 14',
        bookTest: 2,
        sections: [{ topic: 'NATURE' }],
    });
});

it('treats null like a missing field', () => {
    expect(
        issues((t) => {
            t.description = null;
            t.sections[0].content = null;
            question(t).explanation = null;
        }),
    ).toEqual([]);
});

it('names the field that is wrong', () => {
    expect(issues((t) => (t.examCode = 'TOEFL'))).toEqual([
        { path: 'examCode', reason: 'value' },
    ]);
    expect(issues((t) => delete t.kind)).toEqual([
        { path: 'kind', reason: 'missing' },
    ]);
    expect(issues((t) => (t.topic = 'FOOTBALL'))).toEqual([
        { path: 'topic', reason: 'value' },
    ]);
    expect(issues((t) => (t.title = '  '))).toEqual([
        { path: 'title', reason: 'title' },
    ]);
    const at = 'sections[0].groups[0].questions[0]';
    expect(issues((t) => (question(t).number = 0))).toEqual([
        { path: `${at}.number`, reason: 'size' },
    ]);
    expect(issues((t) => (question(t).number = '1'))).toEqual([
        { path: `${at}.number`, reason: 'type' },
    ]);
    expect(
        issues((t) => (question(t).media = [{ kind: 'IMAGE', id: 'x' }])),
    ).toEqual([{ path: `${at}.media`, reason: 'media' }]);
    expect(issues((t) => (question(t).prompt.text = 'a\0b'))).toEqual([
        { path: `${at}.prompt.text`, reason: 'characters' },
    ]);
    expect(issues((t) => (t.sections[0].partCode = 'MATH'))).toEqual([
        { path: 'sections[0].partCode', reason: 'value' },
    ]);
});

it('refuses a file that is not a test', () => {
    for (const file of [null, [], 'x', 3])
        expect(importSchema.safeParse(file).success).toBe(false);
});
