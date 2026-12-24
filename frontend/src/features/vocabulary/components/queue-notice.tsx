import { CloudOff } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import { cn } from '@/lib/utils';
import type { AnswerQueue } from '../hooks/use-answer-queue';

/** Says that answers wait in this browser, when that will not pass in a moment. */
export function QueueNotice({
    queue: { state, pending, error, durable, retry },
    className,
}: {
    queue: AnswerQueue;
    className?: string;
}) {
    const t = useTranslations('vocabulary.study');
    const message = useErrorMessage();
    const count = pending.length;
    const text =
        state === 'offline' || state === 'failed'
            ? t(state, { count })
            : state === 'refused'
              ? t(state, { count, reason: message(error) })
              : !durable && t('notDurable');
    // Always there, so a screen reader hears the text when it comes.
    return (
        <div role="status" className={cn('empty:hidden', className)}>
            {text && (
                <Alert
                    role="presentation"
                    className="bg-warning-soft text-warning border-transparent"
                >
                    <CloudOff />
                    <AlertDescription className="text-foreground flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                        {text}
                        {state === 'refused' && (
                            <Button variant="outline" size="sm" onClick={retry}>
                                {t('retry')}
                            </Button>
                        )}
                    </AlertDescription>
                </Alert>
            )}
        </div>
    );
}
