import {
    Pause,
    Play,
    RotateCcw,
    SkipForward,
    SlidersHorizontal,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import type { Timer, TimerAction } from '../api/study';
import { useFocusBack } from '../hooks/use-focus-back';
import { useTimerActions } from '../hooks/use-timer';
import { ClockForm } from './clock-form';
import { SceneButton } from './scene-button';

const main = {
    IDLE: { action: 'START', text: 'start', icon: Play },
    RUNNING: { action: 'PAUSE', text: 'pause', icon: Pause },
    PAUSED: { action: 'RESUME', text: 'resume', icon: Play },
} as const;

/** One button that matters, and the rest beside it. */
export function ClockButtons({
    roomId,
    timer,
    small,
}: {
    roomId: string | null;
    timer: Timer;
    small?: boolean;
}) {
    const t = useTranslations('room.clock');
    const { press } = useTimerActions(roomId);
    const [changing, change] = useState(false);
    const focusBack = useFocusBack();
    const { mode, status, mayControl } = timer;
    if (!mayControl)
        return <p className="text-sm font-semibold">{t('hostOnly')}</p>;
    const go = (action: TimerAction) =>
        press.mutate({ action, version: timer.version });
    const next = main[status];
    const Icon = next.icon;
    const size = small ? 'size-9' : 'size-12';
    return (
        <div className="flex items-center justify-center gap-2">
            {status !== 'IDLE' && (
                <SceneButton
                    size="icon"
                    className={size}
                    disabled={press.isPending}
                    aria-label={t(mode === 'FREE' ? 'stop' : 'reset')}
                    title={t(mode === 'FREE' ? 'stop' : 'reset')}
                    onClick={() => go('RESET')}
                >
                    <RotateCcw aria-hidden />
                </SceneButton>
            )}
            <SceneButton
                look={status === 'RUNNING' ? 'glass' : 'solid'}
                className={cn(
                    'font-heading',
                    small ? 'h-9 px-4' : 'h-14 min-w-44 px-8 text-xl',
                )}
                disabled={press.isPending}
                onClick={() => go(next.action)}
            >
                <Icon
                    aria-hidden
                    className={cn('fill-current', !small && 'size-5')}
                />
                {t(next.text)}
            </SceneButton>
            {status !== 'IDLE' && mode === 'POMODORO' && (
                <SceneButton
                    size="icon"
                    className={size}
                    disabled={press.isPending}
                    aria-label={t('skip')}
                    title={t('skip')}
                    onClick={() => go('SKIP')}
                >
                    <SkipForward aria-hidden />
                </SceneButton>
            )}
            <SceneButton
                size="icon"
                className={size}
                aria-label={t('change')}
                title={t('change')}
                onClick={() => change(true)}
            >
                <SlidersHorizontal aria-hidden />
            </SceneButton>
            <Dialog open={changing} onOpenChange={change}>
                <DialogContent closeLabel={t('close')} {...focusBack}>
                    <ClockForm
                        roomId={roomId}
                        timer={timer}
                        onDone={() => change(false)}
                    />
                </DialogContent>
            </Dialog>
        </div>
    );
}
