import { Check, CloudOff, LoaderCircle, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';
import type { AnswerQueue } from '../hooks/use-answer-queue';
import type { Study } from './study-page';
import { QueueNotice } from './queue-notice';

/** The page around a question: the way out, how far along, and whether answers are saved. */
export function StudyFrame({
    study: { queue, exit, ...study },
    progress,
    title = study.title,
    description,
    action,
    wide = false,
    children,
}: {
    study: Pick<Study, 'queue' | 'title' | 'exit'>;
    progress?: { done: number; total: number };
    title?: string;
    description?: string;
    action?: ReactNode;
    /** For a board that needs the whole screen. */
    wide?: boolean;
    children: ReactNode;
}) {
    const t = useTranslations('vocabulary.study');
    return (
        <div className="flex min-h-dvh flex-col">
            <header className="bg-background/95 sticky top-0 z-10 flex items-center gap-3 px-3 py-3 md:gap-4 md:px-6">
                <Button variant="outline" size="icon" asChild>
                    <Link href={exit.href} aria-label={exit.text}>
                        <X />
                    </Link>
                </Button>
                <div
                    className={cn(
                        'min-w-0',
                        progress ? 'max-w-[30%] max-md:hidden' : 'flex-1',
                    )}
                >
                    <h1 className="truncate font-sans text-base font-extrabold">
                        {title}
                    </h1>
                    {description && (
                        <p className="text-muted-foreground truncate text-sm font-semibold">
                            {description}
                        </p>
                    )}
                </div>
                {progress && (
                    <>
                        <Progress
                            value={(progress.done / progress.total) * 100}
                            aria-label={t('progress')}
                            className="flex-1"
                        />
                        <span className="font-bold tabular-nums">
                            {progress.done}/{progress.total}
                        </span>
                    </>
                )}
                <Saved queue={queue} />
                {action}
            </header>
            <QueueNotice
                queue={queue}
                className="mx-auto w-full max-w-3xl px-4"
            />
            <main
                className={cn(
                    'mx-auto flex w-full flex-1 flex-col gap-5 px-4 pt-4',
                    wide ? 'max-w-7xl pb-4 md:px-6' : 'max-w-2xl pb-8 md:pt-10',
                )}
            >
                {children}
            </main>
        </div>
    );
}

/** Quiet on purpose: QueueNotice says what needs attention. */
function Saved({ queue: { state } }: { queue: AnswerQueue }) {
    const t = useTranslations('vocabulary.study');
    const text =
        state === 'saved' ? 'saved' : state === 'saving' ? 'saving' : 'waiting';
    const Icon =
        state === 'saved'
            ? Check
            : state === 'saving' || state === 'waiting'
              ? LoaderCircle
              : CloudOff;
    return (
        <span
            className={cn(
                'flex shrink-0 items-center gap-1.5 text-sm font-bold',
                state === 'saved' ? 'text-success' : 'text-muted-foreground',
            )}
        >
            <Icon
                aria-hidden
                className={cn(
                    'size-4',
                    state === 'saving' &&
                        'animate-spin motion-reduce:animate-none',
                )}
            />
            <span className="max-sm:sr-only">{t(text)}</span>
        </span>
    );
}
