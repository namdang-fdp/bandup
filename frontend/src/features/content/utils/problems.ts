import type { Problem } from '../api/tests';
import type { TestForm } from './test-form';

export type Located = {
    /** Like React Hook Form: `sections.0.groups.1.questions.2`, empty for the whole test. */
    path: string;
    section: number | null;
    code: string;
    /** The part that is missing, for PART_MISSING. */
    partCode?: string;
};

/**
 * Points the problems of the last save at the form. What the author deleted since then is left out;
 * the next save answers with new ones.
 */
export function locate(problems: Problem[], form: TestForm): Located[] {
    return problems.flatMap<Located>(({ path, code }) => {
        const [section, group, question] = [...path.matchAll(/\[(\d+)\]/g)].map(
            (match) => Number(match[1]),
        );
        if (section === undefined)
            return [
                { path: '', section: null, code, partCode: path || undefined },
            ];
        const groups = form.sections[section]?.groups;
        if (
            !groups ||
            (group !== undefined && !groups[group]) ||
            (question !== undefined && !groups[group].questions[question])
        )
            return [];
        return [
            {
                path: path.replace(/\[(\d+)\]/g, '.$1'),
                section,
                code,
            },
        ];
    });
}
