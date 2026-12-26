import { expect, it } from 'vitest';
import { aiPrompt, promptEnd } from '@/features/content/utils/ai-prompt';
import { readAnswer } from '@/features/content/utils/read-answer';
import { partsOf, skeleton, typesOf } from '@/lib/exam/exam-structure';

const test = () =>
    skeleton({
        examCode: 'VSTEP',
        kind: 'PART',
        partCode: 'READING_PASSAGE_1',
        title: 'The ferry',
        sourceType: 'BOOK',
    });
const json = JSON.stringify(test(), null, 2);
const read = (text: string) => {
    const result = readAnswer(text);
    return 'value' in result ? result.value.title : result.refusal;
};

it('finds the test among other words', () => {
    for (const answer of [
        json,
        '```json\n' + json + '\n```',
        `Here is {the} JSON you {"asked"} for:\n\n\`\`\`\n${json}\n\`\`\`\nShall I do the next part? {yes}`,
        `For example {"number": 1}. Now all of it: ${json}`,
        // A whole chat.
        aiPrompt({
            examCode: 'IELTS',
            kind: 'PART',
            partCode: 'READING_PASSAGE_1',
        }) + `\nThought for 9 seconds\n${json}`,
    ])
        expect(read(answer), answer.slice(0, 40)).toBe('The ferry');
});

it('is not confused by braces, quotes, fences and HTML in a text', () => {
    const passage =
        'A } brace, a "quote", a \\ and ```js\n{"a": [\n``` <script>alert(1)</script>';
    const odd = test();
    odd.sections![0].content = { passage };
    const result = readAnswer('```json\n' + JSON.stringify(odd) + '\n```');
    expect(result).toMatchObject({
        value: { sections: [{ content: { passage } }] },
    });
});

it('tells an answer that was cut from one that is damaged', () => {
    // Everywhere an AI may stop.
    for (let end = 5; end < json.length - 1; end += 97) {
        expect(read(json.slice(0, end)), `at ${end}`).toBe('cut');
        expect(
            read('```json\n' + json.slice(0, end) + '\n```\nContinue?'),
        ).toBe('cut');
    }
    expect(read(json.replace('"The ferry"', '"The "ferry"'))).toBe('broken');
    expect(read(json.replace('"VSTEP",', '"VSTEP"'))).toBe('broken');
    expect(read('I cannot read this picture.')).toBe('none');
    expect(read(`Copy this. ${json}\n${promptEnd}\n`)).toBe('prompt');
});

it('names the wrong field, and accepts missing answers', () => {
    const wrong = test();
    Object.assign(wrong.sections![0].groups![0], { questionType: 'MCQ' });
    expect(read(JSON.stringify(wrong))).toEqual([
        { path: 'sections[0].groups[0].questionType', reason: 'value' },
    ]);
    expect(read('{"title": "Only this"}')).toContainEqual({
        path: 'examCode',
        reason: 'missing',
    });
    const keyless = test();
    keyless.sections![0].groups![0].questions![0].answers = [];
    const result = readAnswer(JSON.stringify(keyless));
    expect(
        'value' in result &&
            result.value.sections![0].groups![0].questions![0].answers,
    ).toEqual([]);
});

const all = (['VSTEP', 'IELTS'] as const).flatMap((examCode) =>
    partsOf(examCode).map(({ code }) => [examCode, code] as const),
);
it.each(all)('the prompt for %s %s explains itself', (examCode, partCode) => {
    for (const kind of ['FULL', 'SKILL', 'PART'] as const) {
        const prompt = aiPrompt({ examCode, kind, partCode });
        // Its own shape is one that can be imported.
        const shape = readAnswer(prompt.replace(promptEnd, ''));
        expect(shape).toMatchObject({
            value: { examCode, kind, sections: [{ partCode }] },
        });
        if (!('value' in shape)) return;
        const types = typesOf(examCode, partCode);
        const [{ groups }] = shape.value.sections!;
        expect(groups!.map((group) => group.questionType)).toEqual(types);
        for (const type of types) expect(prompt).toContain(`- ${type}: `);
        expect(prompt).not.toMatch(/undefined|null|NaN/);
    }
});

it('starts with the number the part has in a whole test', () => {
    const start = (kind: 'SKILL' | 'PART') =>
        aiPrompt({ examCode: 'VSTEP', kind, partCode: 'READING_PASSAGE_2' });
    expect(start('SKILL')).toContain('10 questions, starting with number 11.');
    expect(start('PART')).toContain('10 questions, starting with number 1.');
});
