import { z } from 'zod';
import type { ExamCode, Skill } from '@/lib/exam/exam-structure';

export const scales: Record<ExamCode, { min: number; max: number }> = {
    VSTEP: { min: 0, max: 10 },
    IELTS: { min: 1, max: 9 },
};
export const scoredSkills = [
    'LISTENING',
    'READING',
    'WRITING',
    'SPEAKING',
] as const satisfies Skill[];

const pad = (value: number) => String(value).padStart(2, '0');
export const isoDay = (date: Date) =>
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

/** Midnight of the learner. Without the time it would be midnight in London. */
export const dayOf = (iso: string) => new Date(`${iso}T00:00`);

/** The exam days that count, by the calendar of the learner. */
export function examDays(now = new Date()) {
    const first = new Date(now);
    first.setFullYear(now.getFullYear() - 2);
    // 29 February becomes 28, as on the server.
    if (first.getMonth() !== now.getMonth()) first.setDate(0);
    return { min: isoDay(first), max: isoDay(now) };
}

/** Vietnamese keyboards write 6,5. */
const toScore = (text: string) => Number(text.trim().replace(',', '.'));

const score = z.string();
/** Messages are keys of placement.scores.errors. */
export const scoresSchema = z
    .object({
        exam: z.enum(['VSTEP', 'IELTS']),
        takenOn: z.string(),
        scores: z.object({
            LISTENING: score,
            READING: score,
            WRITING: score,
            SPEAKING: score,
        }),
    })
    .superRefine(({ exam, takenOn, scores }, context) => {
        const { min, max } = examDays();
        // ISO days sort like the days they name.
        if (!takenOn || takenOn < min || takenOn > max)
            context.addIssue({
                code: 'custom',
                path: ['takenOn'],
                message: 'date',
            });
        const scale = scales[exam];
        const filled = scoredSkills.filter((skill) => scores[skill].trim());
        for (const skill of filled) {
            const value = toScore(scores[skill]);
            if (
                !(value >= scale.min && value <= scale.max) ||
                value * 2 !== Math.round(value * 2)
            )
                context.addIssue({
                    code: 'custom',
                    path: ['scores', skill],
                    message: 'score',
                });
        }
        if (!filled.length)
            context.addIssue({
                code: 'custom',
                path: ['scores', scoredSkills[0]],
                message: 'empty',
            });
    });
export type ScoresForm = z.infer<typeof scoresSchema>;

export const toReport = ({ exam, takenOn, scores }: ScoresForm) => ({
    exam,
    takenOn,
    scores: scoredSkills
        .filter((skill) => scores[skill].trim())
        .map((skill) => ({ skill, score: toScore(scores[skill]) })),
});
