import { useTranslations } from 'next-intl';
import { useEffect } from 'react';
import { cn } from '@/lib/utils';
import type { Timer } from '../api/study';
import { useClock } from '../hooks/use-timer';
import { clockText } from '../utils/clock';

export function usePhaseText({ mode, status, phase }: Timer) {
    const t = useTranslations('room.clock');
    if (status === 'IDLE') return t('ready');
    if (status === 'PAUSED') return t('paused');
    return t(mode === 'FREE' ? 'phase.FOCUS' : `phase.${phase}`);
}

/** Digits are not equally wide in this font, and a clock must not shake. */
const Digits = ({ children }: { children: string }) =>
    [...children].map((digit, i) =>
        digit === ':' ? (
            <span key={i} className="relative -top-[0.06em]">
                :
            </span>
        ) : (
            <span key={i} className="inline-block w-[0.6em]">
                {digit}
            </span>
        ),
    );

/**
 * What time it is in this phase: the sun crosses the sky while the learner focuses, the moon while
 * they rest.
 */
export function SkyClock({ timer, small }: { timer: Timer; small?: boolean }) {
    const t = useTranslations('room.clock');
    const { seconds, share } = useClock(timer);
    const phase = usePhaseText(timer);
    const { mode, status, round, rounds } = timer;
    const free = mode === 'FREE';
    const shown = clockText(seconds);
    const resting = timer.phase !== 'FOCUS';
    // The tab tells the time while the learner reads somewhere else.
    useEffect(() => {
        if (status !== 'RUNNING') return;
        const title = document.title;
        return () => {
            document.title = title;
        };
    }, [status]);
    useEffect(() => {
        if (status === 'RUNNING') document.title = `${shown} · ${phase}`;
    }, [status, shown, phase]);
    // A screen reader asks for the time, it is not told every second.
    const said = t(free ? 'elapsed' : 'left', {
        minutes: Math.floor(seconds / 60),
        seconds: seconds % 60,
    });
    if (small)
        return (
            <div className="flex items-baseline gap-3">
                <p
                    role="timer"
                    aria-label={said}
                    className="font-heading text-4xl leading-none font-extrabold"
                >
                    <Digits>{shown}</Digits>
                </p>
                <p aria-live="polite" className="text-sm font-bold">
                    {phase}
                </p>
            </div>
        );
    return (
        <div
            className={cn(
                // As large as the page leaves room for, with a task and the buttons below it or beside it.
                'grid justify-items-center text-center [--size:clamp(2.75rem,min(var(--wide),(100cqh-13rem)/1.6),13rem)] [--wide:24cqw] [@container(min-width:38rem)_and_(max-height:20rem)]:[--size:clamp(2.75rem,min(var(--wide)*0.58,(100cqh-3rem)/1.6),13rem)]',
                seconds >= 3600 && '[--wide:min(17cqw,10rem)]',
            )}
        >
            <div className="relative grid w-[calc(var(--size)*3.3)] place-items-end justify-items-center pt-[calc(var(--size)*0.62)]">
                <Arc
                    share={free || status === 'IDLE' ? null : 1 - share}
                    resting={resting}
                    still={status !== 'RUNNING'}
                />
                <p
                    role="timer"
                    aria-label={said}
                    className="font-heading text-[length:var(--size)] leading-[0.95] font-extrabold"
                >
                    <Digits>{shown}</Digits>
                </p>
            </div>
            <div className="flex items-center gap-3 text-lg font-bold">
                <p aria-live="polite">{phase}</p>
                {!free && status !== 'IDLE' && (
                    <p className="flex gap-1.5">
                        <span className="sr-only">
                            {t('round', { round, rounds })}
                        </span>
                        {Array.from({ length: rounds }, (_, i) => (
                            <span
                                key={i}
                                aria-hidden
                                className={cn(
                                    'size-2.5 rounded-full border-2 border-white/80',
                                    (i + 1 < round ||
                                        (i + 1 === round && resting)) &&
                                        'bg-white',
                                    i + 1 === round &&
                                        !resting &&
                                        'border-[#ffd75e] bg-[#ffd75e]',
                                )}
                            />
                        ))}
                    </p>
                )}
            </div>
        </div>
    );
}

/** The way across the sky, and how far it has got. */
function Arc({
    share,
    resting,
    still,
}: {
    /** From 0 to 1, or null when there is nothing to measure. */
    share: number | null;
    resting: boolean;
    still: boolean;
}) {
    const at = Math.PI * (share ?? 0);
    const x = 330 - 300 * Math.cos(at);
    const y = 200 - 176 * Math.sin(at);
    const way = 'M30 200A300 176 0 0 1 630 200';
    return (
        <svg
            aria-hidden
            viewBox="0 0 660 230"
            className="absolute inset-x-0 top-0 w-full overflow-visible"
        >
            <path
                d={way}
                fill="none"
                stroke="#fff"
                strokeWidth="3"
                strokeLinecap="round"
                strokeDasharray="1 13"
                opacity="0.55"
            />
            {share !== null && (
                <g transform={`translate(${x} ${y})`} opacity={still ? 0.6 : 1}>
                    {resting ? (
                        <path
                            d="M6 -20a20 20 0 1 0 14 26A16 16 0 0 1 6 -20z"
                            fill="#e9ecff"
                        />
                    ) : (
                        <>
                            <circle r="34" fill="#ffd75e" opacity="0.22" />
                            <circle r="20" fill="#ffd75e" />
                        </>
                    )}
                </g>
            )}
        </svg>
    );
}
