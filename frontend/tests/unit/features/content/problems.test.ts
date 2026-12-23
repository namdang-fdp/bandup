import { readdirSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { locate } from '@/features/content/utils/problems';
import { toForm } from '@/features/content/utils/test-form';
import en from '../../../../messages/en.json';
import vi from '../../../../messages/vi.json';
import { draft } from './fixtures';

const at = (path: string) =>
    locate([{ path, code: 'ANSWER' }], toForm(draft()))[0];

it('points at the form', () => {
    expect(at('sections[0].groups[0].questions[1]')).toEqual({
        path: 'sections.0.groups.0.questions.1',
        section: 0,
        code: 'ANSWER',
    });
    expect(at('sections[1]')).toMatchObject({ path: 'sections.1', section: 1 });
    expect(at('')).toMatchObject({ path: '', section: null });
    expect(at('READING_PASSAGE_2')).toMatchObject({
        path: '',
        section: null,
        partCode: 'READING_PASSAGE_2',
    });
});

it('leaves out what was deleted since the save', () => {
    expect(at('sections[2]')).toBeUndefined();
    expect(at('sections[0].groups[1]')).toBeUndefined();
    expect(at('sections[0].groups[0].questions[2]')).toBeUndefined();
});

it('has a text for every problem the exam policies report', () => {
    const root = new URL(
        '../../../../../backend/src/main/java/com/bandup/modules/content/catalog/policy/',
        import.meta.url,
    );
    const codes = readdirSync(root).flatMap((file) =>
        [
            ...readFileSync(new URL(file, root), 'utf8').matchAll(
                /new Problem\(\s*[^;]*?"([A-Z_]{4,})"\)/g,
            ),
        ].map(([, code]) => code),
    );
    expect(new Set(codes).size).toBe(17);
    for (const messages of [vi, en]) {
        expect(Object.keys(messages.content.problem)).toEqual(
            expect.arrayContaining([...codes, 'OTHER']),
        );
    }
});
