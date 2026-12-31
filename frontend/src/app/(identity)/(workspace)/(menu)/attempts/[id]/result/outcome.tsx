'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { ConfidenceStep } from '@/features/analytics/components/confidence-step';
import { Feelings } from '@/features/analytics/components/feelings';
import { Comments } from '@/features/blog/components/comments';
import { AttemptResult } from '@/features/practice/components/attempt-result';
import { useAttemptQuestions } from '@/features/practice/hooks/use-attempt-questions';
import { wordsOf } from '../../words';

/** What comes after submitting: how sure the learner was, asked once, then the result. */
export function Outcome({ id }: { id: string }) {
    const router = useRouter();
    const asking = useSearchParams().has('confirm');
    return asking ? (
        <Asking
            id={id}
            onDone={() => router.replace(`/attempts/${id}/result`)}
        />
    ) : (
        <AttemptResult
            id={id}
            words={wordsOf(id)}
            below={(testId) => (
                <Comments target={{ kind: 'test', id: testId }} />
            )}
        >
            <Feelings attemptId={id} />
        </AttemptResult>
    );
}

function Asking({ id, onDone }: { id: string; onDone: () => void }) {
    const questions = useAttemptQuestions(id);
    return <ConfidenceStep attemptId={id} {...questions} onDone={onDone} />;
}
