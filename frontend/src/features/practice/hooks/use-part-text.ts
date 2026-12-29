import { useFormatter, useTranslations } from 'next-intl';
import type { ExamCode, Skill } from '@/lib/exam/exam-structure';
import type { TestPart } from '../api/attempts';
import { nameOf, numberOfPart, secondsOf, type Unit } from '../utils/parts';

/** What a card says about its parts. */
export function usePartText() {
    const t = useTranslations('practice.list');
    const content = useTranslations('content');
    const format = useFormatter();
    /** "Phần 1 và 2"; writing has tasks. */
    const label = (skill: Skill, numbers: number[]) =>
        t(skill === 'WRITING' ? 'tasks' : 'parts', {
            numbers: format.list(numbers.map(String), { type: 'conjunction' }),
        });
    const labelOf = (parts: TestPart[]) =>
        label(
            parts[0].skill,
            parts.map((part) => numberOfPart(part.partCode)),
        );
    const minutes = (examCode: ExamCode, parts: TestPart[]) =>
        content('view.minutes', {
            count: Math.round(
                parts.reduce(
                    (sum, part) => sum + secondsOf(examCode, part),
                    0,
                ) / 60,
            ),
        });
    /** The names of the parts, else the title of the test, which then is not said twice. */
    const titles = ({ test, parts }: Unit) => {
        const names = parts.flatMap((part) => nameOf(part) ?? []);
        return names.length
            ? { names, test: test.title }
            : { names: [test.title], test: undefined };
    };
    const types = ({ parts }: Unit) =>
        [
            ...new Set(
                parts.flatMap(({ questionTypes }) =>
                    questionTypes.map((type) => content(`type.${type}`)),
                ),
            ),
        ].join(' · ');
    return { label, labelOf, minutes, titles, types };
}
