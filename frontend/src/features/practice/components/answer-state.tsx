import { Check, CloudOff, Flag, TriangleAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import { cn } from '@/lib/utils';
import type { useAnswers } from '../hooks/use-answers';
import { useAttemptText } from '../hooks/use-attempt-text';

/** Marks a question to look at it again. */
export function MarkButton({
    label,
    marked,
    onChange,
}: {
    label: string;
    marked: boolean;
    onChange: (marked: boolean) => void;
}) {
    const t = useTranslations('practice.attempt');
    return (
        <Button
            variant="ghost"
            aria-pressed={marked}
            aria-label={t('markOne', { label })}
            onClick={() => onChange(!marked)}
            className={cn(
                'text-muted-foreground shrink-0 gap-1.5 px-3 text-sm',
                marked && 'text-warning hover:text-warning',
            )}
        >
            <Flag aria-hidden="true" className={cn(marked && 'fill-current')} />
            <span className="max-sm:hidden">
                {t(marked ? 'marked' : 'mark')}
            </span>
        </Button>
    );
}

type Saving = Pick<
    ReturnType<typeof useAnswers>,
    'state' | 'savedAt' | 'unsent' | 'error' | 'durable' | 'flush'
>;

/** Whether the server has everything. */
export function SaveState({
    state,
    savedAt,
}: Pick<Saving, 'state' | 'savedAt'>) {
    const t = useTranslations('practice.attempt');
    const text = useAttemptText();
    const safe = state === 'saved';
    const moving = state === 'waiting' || state === 'saving';
    return (
        <p
            aria-live="polite"
            className={cn(
                'flex shrink-0 items-center gap-1.5 text-sm font-bold tabular-nums',
                safe
                    ? 'text-success'
                    : moving
                      ? 'text-muted-foreground'
                      : 'text-warning',
            )}
        >
            {safe ? (
                <Check aria-hidden="true" className="size-4" />
            ) : (
                !moving && <CloudOff aria-hidden="true" className="size-4" />
            )}
            <span className="max-sm:sr-only">
                {safe
                    ? savedAt
                        ? t('savedAt', { time: text.time(savedAt) })
                        : t('saved')
                    : t(moving ? 'saving' : 'unsaved')}
            </span>
        </p>
    );
}

/** Stays in sight until every answer has arrived. */
export function Unsaved({ state, unsent, error, durable, flush }: Saving) {
    const t = useTranslations('practice.attempt');
    const message = useErrorMessage();
    const count = unsent.length;
    const trouble = state === 'offline' || state === 'failed';
    return (
        <div role="status">
            {trouble && count > 0 && (
                <div className="bg-warning-soft text-warning flex flex-wrap items-center gap-x-3 px-4 py-1.5 text-sm font-bold md:px-6">
                    <TriangleAlert
                        aria-hidden="true"
                        className="size-4 shrink-0"
                    />
                    <p className="min-w-0 flex-1 basis-52 py-1.5">
                        {!durable
                            ? t('unsafe', { count, reason: message(error) })
                            : state === 'offline'
                              ? t('offline', { count })
                              : t('failed', { count, reason: message(error) })}
                    </p>
                    {state === 'failed' && (
                        <Button
                            variant="link"
                            className="text-warning px-2 underline"
                            onClick={() => void flush()}
                        >
                            {t('retry')}
                        </Button>
                    )}
                </div>
            )}
        </div>
    );
}
