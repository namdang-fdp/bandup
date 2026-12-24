import { partsOf, type ExamCode, type Skill } from '@/lib/exam/exam-structure';

/** Parts by skill, in the order of the exam. `whole` when no part of the skill is missing. */
export function scopeOf(examCode: ExamCode, partCodes: string[]) {
    const exam = partsOf(examCode);
    const skills = [...new Set(exam.map(({ skill }) => skill))];
    return skills
        .map((skill: Skill) => {
            const all = exam.filter((part) => part.skill === skill);
            const parts = all
                .map(({ code }) => code)
                .filter((code) => partCodes.includes(code));
            return { skill, parts, whole: parts.length === all.length };
        })
        .filter(({ parts }) => parts.length);
}
