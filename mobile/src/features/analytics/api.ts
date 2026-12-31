import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { http } from '~/lib/api/client';
import type { components } from '~/lib/api/schema';
import type { Profile } from '~/features/identity/api';

type Schemas = components['schemas'];
export type Progress = Schemas['ProgressResponse'];
export type SkillProgress = Schemas['SkillProgressResponse'];
export type Exam = Progress['exam'];

const getProgress = (exam: Exam, target?: string) =>
    http.get<Progress>('/analytics/progress', { query: { exam, target } });

const useOne = (exam: Exam, target?: string | null) =>
    useQuery({
        queryKey: ['analytics', 'progress', exam, target],
        queryFn: () => getProgress(exam, target ?? undefined),
        placeholderData: keepPreviousData,
    });

/** Progress towards the goal, or in the exam that was picked. */
export function useProgress(
    { targetExam, targetLevel }: Pick<Profile, 'targetExam' | 'targetLevel'>,
    picked?: Exam,
) {
    const targetFor = (exam: Exam) =>
        exam === targetExam ? targetLevel : undefined;
    const asked = picked ?? targetExam ?? 'VSTEP';
    const first = useOne(asked, targetFor(asked));
    // Without a goal the first guess may be an exam they never took.
    const taken = first.data?.exams ?? [];
    const exam =
        picked || targetExam || !taken.length || taken.includes(asked)
            ? asked
            : taken[0];
    return useOne(exam, targetFor(exam));
}
