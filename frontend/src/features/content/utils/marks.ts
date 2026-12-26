import type { SourceMark } from '../api/ai-imports';
import type { TestForm } from './test-form';

export type PlacedMark = {
    key: string;
    /** Like React Hook Form: `sections.0.groups.1.questions.2`. */
    path: string;
    mark: SourceMark;
};

/**
 * Finds the places in the test as it is now. Marks name a question by its number and a group by its
 * position, so what was deleted since the import is left out.
 */
export const place = (marks: SourceMark[], form: TestForm): PlacedMark[] =>
    marks.flatMap((mark, i) => {
        const section = form.sections.findIndex(
            ({ partCode }) => partCode === mark.partCode,
        );
        if (section < 0) return [];
        const at = (path: string) => [{ key: String(i), path, mark }];
        const path = `sections.${section}`;
        if (mark.group === null) return at(path);
        const groups = form.sections[section].groups;
        if (mark.question === null)
            return groups[mark.group] ? at(`${path}.groups.${mark.group}`) : [];
        const holds = (group?: (typeof groups)[number]) =>
            group?.questions.findIndex(
                ({ number }) => number === mark.question,
            ) ?? -1;
        // A group before this one may be gone.
        const group =
            holds(groups[mark.group]) >= 0
                ? mark.group
                : groups.findIndex((one) => holds(one) >= 0);
        return group < 0
            ? []
            : at(`${path}.groups.${group}.questions.${holds(groups[group])}`);
    });
