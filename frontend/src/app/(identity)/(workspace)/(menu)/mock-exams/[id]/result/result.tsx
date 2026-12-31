'use client';

import { Feelings } from '@/features/analytics/components/feelings';
import { MockExamResult } from '@/features/practice/components/mock-exam/result';
import { wordsOf } from '../../../attempts/words';

/** The result, with the questions about the learner's day that every result has. */
export function Result({ id }: { id: string }) {
    return (
        <MockExamResult id={id} words={wordsOf(id)}>
            <Feelings attemptId={id} />
        </MockExamResult>
    );
}
