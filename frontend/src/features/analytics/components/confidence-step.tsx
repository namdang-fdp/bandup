'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { useEffect, useEffectEvent, useState } from 'react';
import { IconTile, skillLooks } from '@/components/exam/exam-labels';
import { FormError } from '@/components/form-error';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { MorphButton } from '@/components/ui/morph-button';
import { Skeleton } from '@/components/ui/skeleton';
import { Workspace } from '@/components/workspace';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import type { Signal } from '../api/analytics';
import { useConfirm, useFreshAnalysis } from '../hooks/use-analytics';

/** Nobody waits longer than this for their score. */
const patienceMs = 3000;

/**
 * Between submitting and the score: were these guesses right? Knowing what was wrong would colour
 * the answer, so it is asked before that or not at all.
 */
export function ConfidenceStep({
    attemptId,
    title,
    labels,
    sent,
    onDone,
}: {
    attemptId: string;
    title?: string;
    /** Names the questions, in the order of the paper. Nothing while it loads. */
    labels?: Map<string, string>;
    /** Resolves when the server has all it needs for a guess. */
    sent: () => Promise<boolean>;
    onDone: () => void;
}) {
    const t = useTranslations('analytics.confirm');
    const { data, isError } = useFreshAnalysis(attemptId, sent);
    const done = useEffectEvent(onDone);
    const ready = !!labels && data?.status === 'READY';
    const unsure = ready
        ? [...labels.keys()].flatMap(
              (id) =>
                  data.signals.find(
                      (one) =>
                          one.questionId === id && one.inferred === 'UNSURE',
                  ) ?? [],
          )
        : [];
    const nothing =
        isError ||
        (ready && (data.confirmation !== 'OPEN' || unsure.length === 0));
    useEffect(() => {
        if (nothing) done();
    }, [nothing]);
    useEffect(() => {
        if (ready) return;
        const timer = setTimeout(done, patienceMs);
        return () => clearTimeout(timer);
    }, [ready]);

    if (!ready || nothing)
        return (
            <Workspace title={title ?? t('title')}>
                <p role="status" className="font-semibold">
                    {t('waiting')}
                </p>
                <Card aria-hidden className="gap-5 px-6">
                    <Skeleton className="h-12 rounded-2xl" />
                    <Skeleton className="h-12 rounded-2xl" />
                    <Skeleton className="h-12 rounded-2xl" />
                </Card>
            </Workspace>
        );
    return (
        <Workspace title={title ?? t('title')} description={t('title')}>
            <Guesses
                attemptId={attemptId}
                unsure={unsure}
                labels={labels}
                onDone={onDone}
            />
        </Workspace>
    );
}

function Guesses({
    attemptId,
    unsure,
    labels,
    onDone,
}: {
    attemptId: string;
    unsure: Signal[];
    labels: Map<string, string>;
    onDone: () => void;
}) {
    const t = useTranslations('analytics.confirm');
    const message = useErrorMessage();
    const why = useReasons();
    const confirm = useConfirm(attemptId);
    const [sure, setSure] = useState<ReadonlySet<string>>(new Set());
    const count = unsure.length - sure.size;
    function toggle(id: string, on: boolean) {
        const next = new Set(sure);
        if (on) next.delete(id);
        else next.add(id);
        setSure(next);
    }
    return (
        <>
            <div className="grid max-w-prose gap-1">
                <h2 className="text-2xl text-balance">
                    {t('question', { count: unsure.length })}
                </h2>
                <p className="text-muted-foreground font-semibold text-pretty">
                    {t('text')}
                </p>
            </div>
            <ul className="grid gap-2" aria-label={t('list')}>
                {unsure.map((signal) => (
                    <li key={signal.questionId}>
                        <Label className="bg-card has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-accent hover:border-ring min-h-16 cursor-pointer gap-3 rounded-2xl border-2 px-4 py-3 text-base leading-snug transition-colors">
                            <Checkbox
                                checked={!sure.has(signal.questionId)}
                                disabled={confirm.isPending}
                                onCheckedChange={(on) =>
                                    toggle(signal.questionId, on === true)
                                }
                                className="size-5"
                            />
                            <span className="max-sm:hidden">
                                <IconTile {...skillLooks[signal.skill]} />
                            </span>
                            <span className="min-w-0">
                                <span className="block font-extrabold">
                                    {labels.get(signal.questionId)}{' '}
                                </span>
                                <span className="text-muted-foreground block text-sm font-semibold">
                                    {why(signal)}
                                </span>
                            </span>
                        </Label>
                    </li>
                ))}
            </ul>
            <FormError>{confirm.error && message(confirm.error)}</FormError>
            <div className="flex flex-wrap items-center gap-3 *:max-sm:w-full sm:flex-row-reverse">
                <MorphButton
                    phase={
                        confirm.isPending || confirm.isSuccess ? 'busy' : 'idle'
                    }
                    busyLabel={t('saving')}
                    onClick={() =>
                        confirm.mutate(
                            {
                                skipped: false,
                                answers: unsure.map(({ questionId }) => ({
                                    questionId,
                                    confidence: sure.has(questionId)
                                        ? 'SURE'
                                        : 'UNSURE',
                                })),
                            },
                            { onSuccess: onDone },
                        )
                    }
                >
                    {count ? t('confirm', { count }) : t('none')}
                </MorphButton>
                <Button
                    variant="ghost"
                    disabled={confirm.isPending}
                    onClick={() => {
                        // Whether this arrives or not, the score is next.
                        confirm.mutate({ skipped: true, answers: [] });
                        onDone();
                    }}
                >
                    {t('skip')}
                </Button>
            </div>
        </>
    );
}

/** Why a question is on the list, in the words of the learner's own actions. */
function useReasons() {
    const t = useTranslations('analytics.reason');
    const format = useFormatter();
    return (signal: Signal) =>
        signal.signs
            .map((sign) => {
                if (sign === 'CHANGED')
                    return t('changed', { count: signal.changeCount });
                if (sign === 'RETURNED')
                    return t('returned', { count: signal.revisitCount });
                if (sign === 'FLAGGED') return t('flagged');
                return t('slow', {
                    times: format.number(
                        signal.totalTimeMs! / Math.max(1, signal.medianMs!),
                        { maximumFractionDigits: 1 },
                    ),
                });
            })
            .join(' · ');
}
