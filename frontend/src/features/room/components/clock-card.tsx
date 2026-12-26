import { Pause, Play, RotateCcw, Settings2, SkipForward } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import type { Timer, TimerAction } from '../api/study';
import { useFocusBack } from '../hooks/use-focus-back';
import { useClock, useStudy, useTimerActions } from '../hooks/use-timer';
import { useRoomPreferences } from '../stores/room-preferences';
import { clockText, toSpan } from '../utils/clock';
import { ClockForm } from './clock-form';
import { SceneView } from './scenes';

const circle = 2 * Math.PI * 96;

/** The clock of the room, or the own one, in front of the learner's scene. */
export function ClockCard({
    roomId,
    timer,
}: {
    roomId: string | null;
    timer: Timer;
}) {
    const t = useTranslations('room.clock');
    const scene = useRoomPreferences((preferences) => preferences.scene);
    const { press } = useTimerActions(roomId);
    const [changing, change] = useState(false);
    const focusBack = useFocusBack();
    const go = (action: TimerAction) =>
        press.mutate({ action, version: timer.version });
    const { mode, status, mayControl } = timer;
    return (
        <Card className="enter items-center gap-5 overflow-hidden p-0 pb-6 text-center">
            <div className="relative grid w-full place-items-center overflow-hidden p-6">
                <SceneView name={scene} />
                <Face timer={timer} />
            </div>
            <div className="grid justify-items-center gap-4 px-5">
                <p className="text-muted-foreground font-semibold">
                    {mode === 'FREE'
                        ? t('free')
                        : t('lengths', {
                              focus: timer.focusMinutes,
                              rest: timer.shortBreakMinutes,
                              long: timer.longBreakMinutes,
                              rounds: timer.rounds,
                          })}
                </p>
                {mayControl ? (
                    <div className="flex flex-wrap justify-center gap-2">
                        {status === 'IDLE' && (
                            <Button
                                size="lg"
                                disabled={press.isPending}
                                onClick={() => go('START')}
                            >
                                <Play aria-hidden />
                                {t('start')}
                            </Button>
                        )}
                        {status === 'RUNNING' && (
                            <Button
                                size="lg"
                                variant="secondary"
                                disabled={press.isPending}
                                onClick={() => go('PAUSE')}
                            >
                                <Pause aria-hidden />
                                {t('pause')}
                            </Button>
                        )}
                        {status === 'PAUSED' && (
                            <Button
                                size="lg"
                                disabled={press.isPending}
                                onClick={() => go('RESUME')}
                            >
                                <Play aria-hidden />
                                {t('resume')}
                            </Button>
                        )}
                        {status !== 'IDLE' && mode === 'POMODORO' && (
                            <Button
                                size="lg"
                                variant="outline"
                                disabled={press.isPending}
                                onClick={() => go('SKIP')}
                            >
                                <SkipForward aria-hidden />
                                {t('skip')}
                            </Button>
                        )}
                        {status !== 'IDLE' && (
                            <Button
                                size="lg"
                                variant="ghost"
                                disabled={press.isPending}
                                onClick={() => go('RESET')}
                            >
                                <RotateCcw aria-hidden />
                                {t(mode === 'FREE' ? 'stop' : 'reset')}
                            </Button>
                        )}
                        <Button
                            size="lg"
                            variant="ghost"
                            onClick={() => change(true)}
                        >
                            <Settings2 aria-hidden />
                            {t('change')}
                        </Button>
                    </div>
                ) : (
                    <p className="text-muted-foreground text-sm">
                        {t('hostOnly')}
                    </p>
                )}
                <Today />
            </div>
            <Dialog open={changing} onOpenChange={change}>
                <DialogContent closeLabel={t('close')} {...focusBack}>
                    <ClockForm
                        roomId={roomId}
                        timer={timer}
                        onDone={() => change(false)}
                    />
                </DialogContent>
            </Dialog>
        </Card>
    );
}

export function usePhaseText({ mode, status, phase }: Timer) {
    const t = useTranslations('room.clock');
    if (status === 'IDLE') return t('ready');
    if (status === 'PAUSED') return t('paused');
    return t(mode === 'FREE' ? 'phase.FOCUS' : `phase.${phase}`);
}

function Face({ timer }: { timer: Timer }) {
    const t = useTranslations('room.clock');
    const { seconds, share } = useClock(timer);
    const phase = usePhaseText(timer);
    const free = timer.mode === 'FREE';
    const shown = clockText(seconds);
    const resting = timer.phase !== 'FOCUS';
    // The tab tells the time while the learner reads somewhere else.
    useEffect(() => {
        if (timer.status !== 'RUNNING') return;
        const title = document.title;
        return () => {
            document.title = title;
        };
    }, [timer.status]);
    useEffect(() => {
        if (timer.status === 'RUNNING') document.title = `${shown} · ${phase}`;
    }, [timer.status, shown, phase]);
    return (
        <div className="bg-card/90 relative grid size-60 place-items-center rounded-full shadow-sm">
            <svg
                aria-hidden
                viewBox="0 0 220 220"
                className="absolute inset-0 size-full p-2"
            >
                <circle
                    cx="110"
                    cy="110"
                    r="96"
                    fill="none"
                    strokeWidth="14"
                    className="stroke-muted"
                />
                {!free && (
                    <circle
                        cx="110"
                        cy="110"
                        r="96"
                        fill="none"
                        strokeWidth="14"
                        strokeLinecap="round"
                        strokeDasharray={circle}
                        strokeDashoffset={circle * (1 - share)}
                        transform="rotate(-90 110 110)"
                        className={cn(
                            'transition-[stroke-dashoffset] duration-300 ease-linear motion-reduce:transition-none',
                            resting ? 'stroke-success' : 'stroke-primary',
                        )}
                    />
                )}
            </svg>
            <div className="relative grid gap-1">
                {/* A screen reader asks for the time, it is not told every second. */}
                <p
                    role="timer"
                    aria-label={t(free ? 'elapsed' : 'left', {
                        minutes: Math.floor(seconds / 60),
                        seconds: seconds % 60,
                    })}
                    className={cn(
                        'font-mono font-semibold tabular-nums',
                        seconds >= 3600 ? 'text-4xl' : 'text-5xl',
                    )}
                >
                    {shown}
                </p>
                <p
                    aria-live="polite"
                    className={cn(
                        'text-sm font-extrabold',
                        resting ? 'text-success' : 'text-brand-text',
                    )}
                >
                    {phase}
                </p>
                {!free && timer.status !== 'IDLE' && (
                    <p className="text-muted-foreground text-xs font-semibold">
                        {t('round', {
                            round: timer.round,
                            rounds: timer.rounds,
                        })}
                    </p>
                )}
            </div>
        </div>
    );
}

/** Focus of the learner's own day, in every room and alone. */
function Today() {
    const t = useTranslations('room.clock');
    const { data: study } = useStudy();
    if (!study) return null;
    const { session, todaySeconds, now } = study;
    // Only whole minutes show, so this answer is good until the next one.
    const { hours, minutes } = toSpan(todaySeconds);
    return (
        <p key={now} className="text-muted-foreground text-sm font-semibold">
            {t(hours ? 'todayHours' : 'today', { hours, minutes })}
            {session?.focusing && ` · ${t('counting')}`}
        </p>
    );
}
