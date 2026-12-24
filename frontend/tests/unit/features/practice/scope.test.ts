import { expect, it } from 'vitest';
import { scopeOf } from '@/features/practice/utils/scope';

const reading = [1, 2, 3, 4].map((n) => `READING_PASSAGE_${n}`);

it('knows when every part of a skill is there', () => {
    expect(scopeOf('VSTEP', reading)).toEqual([
        { skill: 'READING', parts: reading, whole: true },
    ]);
    expect(scopeOf('VSTEP', ['READING_PASSAGE_2'])).toEqual([
        { skill: 'READING', parts: ['READING_PASSAGE_2'], whole: false },
    ]);
    // IELTS has no fourth passage.
    expect(scopeOf('IELTS', reading.slice(0, 3))[0].whole).toBe(true);
});

it('keeps the order of the exam, whatever order the parts come in', () => {
    const scope = scopeOf('VSTEP', [
        'WRITING_TASK_2',
        'LISTENING_PART_3',
        'LISTENING_PART_1',
        'LISTENING_PART_2',
    ]);
    expect(scope.map(({ skill, whole }) => [skill, whole])).toEqual([
        ['LISTENING', true],
        ['WRITING', false],
    ]);
    expect(scope[0].parts[0]).toBe('LISTENING_PART_1');
});

it('survives a part the exam does not have', () => {
    expect(scopeOf('VSTEP', ['READING_PASSAGE_9', 'NOPE'])).toEqual([]);
});
