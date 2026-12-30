import { X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import { cn } from '@/lib/utils';
import type { Turn } from '../api/speaking';
import { clockText } from '../hooks/use-seconds';
import {
    forgetOut,
    roomOf,
    useLastOut,
    useQueueAgain,
    useSecondsLeft,
} from './use-turn';

/** The place in the queue, on every page but the waiting room itself. */
export function QueueBar({ turn }: { turn: Turn | null }) {
    const t = useTranslations('speaking.queue');
    const path = usePathname();
    const out = useLastOut((last) => last.out);
    const about = turn ?? out;
    if (!about || path === roomOf(about)) return null;
    const called = turn?.state === 'CALLED';
    return (
        <aside
            aria-label={t('label')}
            data-queue-bar
            className={cn(
                'animate-in slide-in-from-bottom-4 fade-in fixed right-4 bottom-4 z-50 max-w-[calc(100vw-2rem)] rounded-3xl border shadow-lg motion-reduce:animate-none',
                // Above the study room, which has the same corner.
                '[body:has([data-room-dock])_&]:bottom-20',
                called ? 'bg-brand-soft border-primary' : 'bg-card',
            )}
        >
            {/* Only this is read out, never each second. */}
            <p role="status" className="sr-only">
                {called
                    ? t('calledTitle')
                    : turn
                      ? t('place', { place: turn.place })
                      : ''}
            </p>
            {turn ? (
                called ? (
                    <Called turn={turn} />
                ) : (
                    <Link
                        href={roomOf(turn)}
                        className="hover:bg-accent focus-visible:ring-ring/50 block rounded-3xl px-4 py-2.5 font-bold outline-none focus-visible:ring-[3px]"
                    >
                        {t('bar', { place: turn.place, minutes: turn.minutes })}
                    </Link>
                )
            ) : (
                <Lost />
            )}
        </aside>
    );
}

const Row = ({ children }: { children: ReactNode }) => (
    <div className="flex items-center gap-3 py-2 pr-2 pl-4">{children}</div>
);

function Called({ turn }: { turn: Turn }) {
    const t = useTranslations('speaking.queue');
    const seconds = useSecondsLeft(turn.calledUntil);
    return (
        <Row>
            <p className="text-brand-text font-extrabold">
                {t('calledTitle')}{' '}
                <span role="timer" className="font-mono tabular-nums">
                    {clockText(seconds)}
                </span>
            </p>
            <Button size="sm" asChild>
                <Link href={roomOf(turn)}>{t('enter')}</Link>
            </Button>
        </Row>
    );
}

function Lost() {
    const t = useTranslations('speaking.queue');
    const message = useErrorMessage();
    const again = useQueueAgain();
    const out = useLastOut((last) => last.out)!;
    return (
        <Row>
            <p role="alert" className="min-w-0 text-sm font-bold text-pretty">
                {again.error ? message(again.error) : t(`out.${out.reason}`)}
            </p>
            {out.reason !== 'CLOSED' &&
                (out.examId ? (
                    <Button size="sm" asChild onClick={forgetOut}>
                        <Link href={`/mock-exams/${out.examId}`}>
                            {t('again')}
                        </Link>
                    </Button>
                ) : (
                    <Button
                        size="sm"
                        disabled={again.isPending}
                        onClick={() => again.mutate(out.sessionId)}
                    >
                        {t('again')}
                    </Button>
                ))}
            <Button
                size="icon"
                variant="ghost"
                aria-label={t('close')}
                onClick={forgetOut}
            >
                <X aria-hidden />
            </Button>
        </Row>
    );
}
