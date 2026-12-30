import { minWords, slotsOf } from '@/lib/exam/exam-structure';
import type { PaperGroup, PaperQuestion, PaperSection } from '../api/attempts';
import type { Answer } from './pending-answers';

export type Item = {
    id: string;
    /** "12", or "21–22" for a question that asks for two answers. */
    label: string;
    numbers: number[];
    group: PaperGroup;
    question: PaperQuestion;
};

export const questionsOf = (section: PaperSection): Item[] =>
    section.groups.flatMap((group) =>
        group.questions.map((question) => {
            const slots = slotsOf(group.questionType, question.points);
            const numbers = Array.from(
                { length: slots },
                (_, i) => question.number + i,
            );
            return {
                id: question.id,
                label: [...new Set([numbers[0], numbers.at(-1)])].join('–'),
                numbers,
                group,
                question,
            };
        }),
    );

/** How many numbers these questions take. */
export const countOf = (items: Item[]) =>
    items.reduce((sum, { numbers }) => sum + numbers.length, 0);

export const isAnswered = (answer?: Pick<Answer, 'choices' | 'text'>) =>
    !!answer && (answer.choices.length > 0 || answer.text.trim() !== '');

type Given = { choices: string[]; text?: string | null };
/** Whether two versions would be marked the same. No answer is the same as an empty one. */
export function sameAnswer(one?: Given, other?: Given) {
    const plain = (given?: Given) =>
        JSON.stringify([[...(given?.choices ?? [])].sort(), given?.text ?? '']);
    return plain(one) === plain(other);
}

export const countWords = (text: string) =>
    text.split(/\s+/).filter(Boolean).length;

/** Letters and essays that were begun and are shorter than the task asks for. */
export const shortEssays = (
    sections: PaperSection[],
    answers: ReadonlyMap<string, Pick<Answer, 'text'>>,
) =>
    sections.flatMap((section) =>
        section.skill === 'WRITING'
            ? questionsOf(section).flatMap(({ id, group }) => {
                  const count = countWords(answers.get(id)?.text ?? '');
                  const least = minWords(group.questionType) ?? 0;
                  return count > 0 && count < least
                      ? [{ id, partCode: section.partCode, count, least }]
                      : [];
              })
            : [],
    );
