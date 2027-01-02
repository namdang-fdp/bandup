import {
    minutesOf,
    minWords,
    slotsOf,
    type ExamCode,
} from '../../../../frontend/src/lib/exam/exam-structure';
import type { Attempt, PaperGroup, PaperQuestion, PaperSection } from './api';

// Like questions.ts of the site, which imports by an alias this app does not have.

export type Answer = {
    choices: string[];
    text: string;
    markedForReview: boolean;
};
export const blank: Answer = { choices: [], text: '', markedForReview: false };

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

type Given = { choices: string[]; text?: string | null };
export const isAnswered = (answer?: Given) =>
    !!answer && (answer.choices.length > 0 || !!answer.text?.trim());

/** Whether two versions would be marked the same. No answer is the same as an empty one. */
export function sameAnswer(one?: Given, other?: Given) {
    const plain = (given?: Given) =>
        JSON.stringify([[...(given?.choices ?? [])].sort(), given?.text ?? '']);
    return plain(one) === plain(other);
}

/** What the server has, by question. */
export const savedAnswers = ({ sections }: Pick<Attempt, 'sections'>) =>
    new Map<string, Answer>(
        sections
            .flatMap(({ answers }) => answers)
            .map(({ questionId, choices, text, markedForReview }) => [
                questionId,
                { choices, text: text ?? '', markedForReview },
            ]),
    );

export const countWords = (text: string) =>
    text.split(/\s+/).filter(Boolean).length;

/** Letters and essays that were begun and are shorter than the task asks for. */
export const shortEssays = (
    sections: PaperSection[],
    answers: ReadonlyMap<string, Answer>,
) =>
    sections
        .filter(({ skill }) => skill === 'WRITING')
        .flatMap((section) =>
            questionsOf(section).flatMap(({ id, group }) => {
                const count = countWords(answers.get(id)?.text ?? '');
                const least = minWords(group.questionType) ?? 0;
                return count > 0 && count < least
                    ? [{ id, partCode: section.partCode, count, least }]
                    : [];
            }),
        );

export const secondsOf = (
    examCode: ExamCode,
    part: { durationSeconds: number | null; partCode: string },
) => part.durationSeconds ?? minutesOf(examCode, part.partCode) * 60;
