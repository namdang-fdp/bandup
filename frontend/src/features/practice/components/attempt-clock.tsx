import { Timer } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';
import { useCountdown } from '../hooks/use-countdown';

const warnAt = [300, 60];
const warningMs = 8000;

/** 04:09, and 1:04:09 from an hour on. */
export const digits = (seconds: number) =>
    [
        ...(seconds >= 3600 ? [Math.floor(seconds / 3600)] : []),
        Math.floor(seconds / 60) % 60,
        seconds % 60,
    ]
        .map((value, i) => (i || seconds < 3600 ? pad(value) : value))
        .join(':');
const pad = (value: number) => String(value).padStart(2, '0');

/** The time left. At five minutes and at one it says so in words for a moment. */
export function AttemptClock({ deadlineAt }: { deadlineAt: string }) {
    const t = useTranslations('practice.attempt');
    const left = useCountdown(deadlineAt)!;
    const [before, setBefore] = useState(left);
    const [minutes, setMinutes] = useState<number>();
    if (left !== before) {
        setBefore(left);
        if (left > 0 && warnAt.some((mark) => before > mark && left <= mark))
            setMinutes(Math.ceil(left / 60));
    }
    useEffect(() => {
        if (!minutes) return;
        const timer = setTimeout(() => setMinutes(undefined), warningMs);
        return () => clearTimeout(timer);
    }, [minutes]);
    return (
        <div
            className={cn(
                'flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 font-bold transition-colors duration-300',
                left <= warnAt[0] && 'text-warning',
                minutes && 'bg-warning-soft',
            )}
        >
            <Timer aria-hidden="true" className="size-4.5 max-sm:hidden" />
            <span
                role="timer"
                aria-label={t('timeLeft')}
                className={cn('font-mono tabular-nums', minutes && 'sr-only')}
            >
                {digits(left)}
            </span>
            <span role="status" className="text-sm empty:hidden">
                {minutes && t('minutesLeft', { minutes })}
            </span>
        </div>
    );
}
