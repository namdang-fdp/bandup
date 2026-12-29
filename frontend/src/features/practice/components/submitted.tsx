import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { OpenPage } from '@/components/open-page';
import { ApiError } from '@/lib/api/errors';
import type { AttemptResult, Paper } from '../api/attempts';
import { usePaper, useResult } from '../hooks/use-attempts';
import { RemovedTest } from './removed-test';

/** Waits for a result and its paper. An attempt that is still open goes back to its page. */
export function Submitted({
    id,
    bare,
    removed,
    children,
}: {
    id: string;
    bare?: boolean;
    /** Scores of its own to show when the test no longer exists. */
    removed?: (result: AttemptResult) => ReactNode;
    children: (
        result: AttemptResult,
        paper: Paper,
        renew: () => unknown,
        /** The last try to read the result again got no answer. */
        offline: boolean,
    ) => ReactNode;
}) {
    const t = useTranslations('identity');
    const router = useRouter();
    const query = useResult(id);
    const paper = usePaper(id);
    const frame = { bare, back: { href: '/attempts', text: t('history') } };
    const open =
        query.error instanceof ApiError &&
        query.error.code === 'ATTEMPT_NOT_SUBMITTED';
    useEffect(() => {
        if (open) router.replace(`/attempts/${id}`);
    }, [open, router, id]);
    if (open) return null;
    const offline = query.isPaused || query.isError;
    return (
        <OpenPage {...frame} query={query}>
            {(result) =>
                result.testRemoved ? (
                    <RemovedTest result={result}>
                        {removed?.(result)}
                    </RemovedTest>
                ) : (
                    <OpenPage {...frame} query={paper}>
                        {(data) =>
                            children(
                                result,
                                data,
                                () => paper.refetch(),
                                offline,
                            )
                        }
                    </OpenPage>
                )
            }
        </OpenPage>
    );
}
