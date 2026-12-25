import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import type { SaveTest } from '@/features/content/api/tests';
import { importSchema } from '@/features/content/schemas/test';
import { shapeOf, slotsOf } from '@/lib/exam/exam-structure';

const read = (name: string): SaveTest =>
    importSchema.parse(
        JSON.parse(
            readFileSync(
                new URL(
                    `../../../../../docs/samples/${name}.json`,
                    import.meta.url,
                ),
                'utf8',
            ),
        ),
    );

it.each([
    ['band-52/vstep-listening-1', 8],
    ['band-52/vstep-reading-1', 10],
    ['band-52/vstep-writing-1', 1],
    ['band-52/ielts-listening-1', 10],
    ['band-52/ielts-reading-1', 13],
    ['band-95/vstep-listening-placement', 12],
    ['band-95/vstep-reading-placement', 10],
])('%s can be imported and has %i questions in order', (name, count) => {
    const { sections } = read(name);
    let next = 1;
    for (const { questionType, content, questions } of sections![0].groups!) {
        for (const { number, prompt, answers, explanation } of questions!) {
            expect(number).toBe(next);
            next += slotsOf(questionType, answers?.length ?? 1);
            if (shapeOf(questionType) === 'OPEN') continue;
            expect(explanation?.vi, `question ${number}`).toBeTruthy();
            const options = prompt.options ?? content?.options;
            if (options)
                expect(options.map(({ key }) => key)).toEqual(
                    expect.arrayContaining(answers!),
                );
        }
    }
    expect(next - 1).toBe(count);
});

it('covers many kinds of question, and has the words of what is heard', () => {
    const [part] = read('band-52/ielts-reading-1').sections!;
    const types = new Set(part.groups!.map((group) => group.questionType));
    expect(types.size).toBeGreaterThanOrEqual(5);
    for (const type of ['MULTI_RESPONSE', 'MATCHING_INFORMATION', 'COMPLETION'])
        expect(types).toContain(type);
    for (const name of [
        'band-52/vstep-listening-1',
        'band-52/ielts-listening-1',
    ])
        expect(read(name).sections![0].content?.transcript).toBeTruthy();
});
