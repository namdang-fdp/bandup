import type { IdeaQuestion, SubmitIdea } from '../api/ideas';

type Level = SubmitIdea['targetLevel'];
export const levels: Level[] = ['B1', 'B2', 'C1'];

/** The level to start from. IELTS bands are matched to levels, and without a goal it is B2. */
export function levelOf({
    targetExam,
    targetLevel,
}: {
    targetExam?: string | null;
    targetLevel?: string | null;
}): Level {
    if (targetExam !== 'IELTS')
        return levels.find((level) => level === targetLevel) ?? 'B2';
    const band = Number(targetLevel);
    if (!band) return 'B2';
    return band < 5.5 ? 'B1' : band < 7 ? 'B2' : 'C1';
}

/** The next question without an answer, first of the same topic. */
export function nextQuestion(questions: IdeaQuestion[], id: string) {
    const at = questions.findIndex((question) => question.id === id);
    const open = [
        ...questions.slice(at + 1),
        ...questions.slice(0, Math.max(at, 0)),
    ].filter(({ latest }) => !latest);
    return (
        open.find(({ topic }) => topic === questions[at]?.topic) ?? open.at(0)
    );
}

/** Only what the browser refused to store. */
const memory = new Map<string, string>();

/**
 * What a learner wrote but did not submit, kept in this browser. The key holds the user: whoever
 * signs in next on this computer does not see it.
 */
export function draftOf(userId: string, questionId: string) {
    const key = `bandup.idea.${userId}.${questionId}`;
    return {
        read() {
            try {
                return memory.get(key) ?? localStorage.getItem(key) ?? '';
            } catch {
                return '';
            }
        },
        write(text: string) {
            memory.delete(key);
            try {
                if (text) localStorage.setItem(key, text);
                else localStorage.removeItem(key);
            } catch {
                memory.set(key, text);
            }
        },
    };
}
