import { expect, it } from 'vitest';
import {
    countWords,
    isAnswered,
    questionsOf,
} from '@/features/practice/utils/questions';
import { group, question, section } from './fixtures';

const answer = (changes: object) => ({
    choices: [],
    text: '',
    markedForReview: false,
    ...changes,
});

it('gives a question with two answers both of its numbers', () => {
    const items = questionsOf(
        section('READING_PASSAGE_2', [
            group('MCQ_SINGLE', [question(20)]),
            group('MULTI_RESPONSE', [question(21, { points: 2 })]),
            group('COMPLETION', [question(23)]),
        ]),
    );
    expect(items.map(({ label }) => label)).toEqual(['20', '21–22', '23']);
    expect(items[1].numbers).toEqual([21, 22]);
    expect(items[1].group.questionType).toBe('MULTI_RESPONSE');
    expect(items[1].question.id).toBe('q-21');
});

it('counts words the way people do', () => {
    expect(countWords("It's a well-known  fact.\n")).toBe(4);
    expect(countWords(' \n ')).toBe(0);
});

it('takes neither spaces nor a mark for an answer', () => {
    expect(isAnswered(undefined)).toBe(false);
    expect(isAnswered(answer({ text: '  \n' }))).toBe(false);
    expect(isAnswered(answer({ markedForReview: true }))).toBe(false);
    expect(isAnswered(answer({ text: 'x' }))).toBe(true);
    expect(isAnswered(answer({ choices: ['A'] }))).toBe(true);
});
