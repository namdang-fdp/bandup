import {
    partsOf,
    type ExamCode,
} from '../../../../frontend/src/lib/exam/exam-structure';

/** Parts by skill, in the order of the exam. `whole` when no part of the skill is missing. */
export function scopeOf(examCode: ExamCode, partCodes: string[]) {
    const exam = partsOf(examCode);
    return [...new Set(exam.map(({ skill }) => skill))]
        .map((skill) => {
            const all = exam.filter((part) => part.skill === skill);
            const parts = all
                .map(({ code }) => code)
                .filter((code) => partCodes.includes(code));
            return { skill, parts, whole: parts.length === all.length };
        })
        .filter(({ parts }) => parts.length);
}
