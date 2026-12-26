import type { ExaminerInfo, StartSession } from '../../api/speaking';

/** What a learner decides before the room opens. The rest is remembered from the last time. */
export type Choices = {
    mode: StartSession['mode'];
    testId: string;
    /** Empty for the whole test. */
    sectionId: string;
};

/** For the learner who wants no face. */
export const BU = 'BU';

/** Whom the learner chose, or the first one. Null for Bu. */
export function chosenExaminer(
    all: ExaminerInfo[] | undefined,
    wanted: string | null,
): ExaminerInfo | null {
    // A face that was deleted, or is still in Blender, is nobody to talk to.
    const ready = (all ?? []).filter(({ status }) => status === 'READY');
    return (
        ready.find(({ id }) => id === wanted) ??
        (wanted === BU ? null : (ready[0] ?? null))
    );
}
