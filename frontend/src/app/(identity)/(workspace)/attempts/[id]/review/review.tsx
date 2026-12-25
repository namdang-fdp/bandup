'use client';

import { useSearchParams } from 'next/navigation';
import { Skeleton } from '@/components/ui/skeleton';
import { useAnalysis } from '@/features/analytics/hooks/use-analytics';
import { sureWrongOf } from '@/features/analytics/utils/confidence';
import { AttemptReview } from '@/features/practice/components/attempt-review';

/** The review also knows which wrong answers the learner had been sure of. */
export function Review({ id }: { id: string }) {
    const { data, isPending } = useAnalysis(id);
    // Only that list has to wait. Without it the review shows everything.
    if (useSearchParams().get('show') === 'sure' && isPending)
        return (
            <main aria-busy className="mx-auto w-full max-w-5xl px-4 py-8">
                <Skeleton className="h-40 rounded-2xl" />
            </main>
        );
    return <AttemptReview id={id} sureWrong={data && sureWrongOf(data)} />;
}
