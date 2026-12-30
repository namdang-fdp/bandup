import { PenLine } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useKeptSwitch } from '../hooks/use-kept-switch';
import type { TimeSpent } from '../utils/time-spent';
import { digits } from './attempt-clock';

const tickMs = 1000;
/** A computer that slept wakes up with one long tick, which nobody spent writing. */
const longestTickMs = 5000;

/** How long this part was written on, counted only while the page can be seen. */
export function WritingClock({
    section,
    time,
    limit,
}: {
    section: string;
    time: TimeSpent;
    /** Seconds the exam gives this part. */
    limit: number;
}) {
    const t = useTranslations('practice.attempt');
    const [spent, setSpent] = useState(() => time.of(section));
    const [shown, show] = useKeptSwitch('writing-clock', true);
    useEffect(() => {
        let seconds = time.of(section);
        let last = performance.now();
        let timer: ReturnType<typeof setInterval> | undefined;
        function count() {
            const now = performance.now();
            seconds += Math.min(now - last, longestTickMs) / 1000;
            last = now;
            // Another tab may have the same part open. Only one of them counts.
            seconds = Math.max(seconds, time.of(section));
            time.write(section, seconds);
            setSpent(seconds);
        }
        function stop() {
            if (timer === undefined) return;
            clearInterval(timer);
            timer = undefined;
            count();
        }
        function follow() {
            if (document.visibilityState === 'hidden') return stop();
            if (timer !== undefined) return;
            last = performance.now();
            timer = setInterval(count, tickMs);
        }
        follow();
        document.addEventListener('visibilitychange', follow);
        return () => {
            document.removeEventListener('visibilitychange', follow);
            stop();
        };
    }, [section, time]);

    const over = limit > 0 && spent > limit;
    return (
        <Button
            variant="ghost"
            aria-pressed={shown}
            // Once a minute is enough for who hears it.
            aria-label={t('written', { minutes: Math.floor(spent / 60) })}
            title={t(shown ? 'hideWritten' : 'showWritten')}
            onClick={() => show(!shown)}
            className={cn(
                'shrink-0 gap-1.5 px-2.5',
                over && 'text-warning hover:text-warning',
                over && shown && 'bg-warning-soft',
            )}
        >
            <PenLine
                aria-hidden="true"
                className={cn('size-4.5', shown && 'max-sm:hidden')}
            />
            {shown && (
                <span className="font-mono font-bold tabular-nums">
                    {digits(Math.floor(spent))}
                </span>
            )}
        </Button>
    );
}
