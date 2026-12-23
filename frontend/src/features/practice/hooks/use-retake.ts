import type { Attempt } from '../api/attempts';
import { useStart } from './use-attempts';

/** Starts the same parts again, with as much time as before. */
export function useRetake({
    testId,
    startedAt,
    deadlineAt,
    sections,
}: Pick<Attempt, 'testId' | 'startedAt' | 'deadlineAt'> & {
    sections: { sectionId: string }[];
}) {
    const start = useStart();
    return {
        ...start,
        retake: () =>
            start.mutate({
                testId,
                sectionIds: sections.map(({ sectionId }) => sectionId),
                ...(deadlineAt && {
                    timeLimitSeconds: Math.round(
                        (Date.parse(deadlineAt) - Date.parse(startedAt)) / 1000,
                    ),
                }),
            }),
    };
}
