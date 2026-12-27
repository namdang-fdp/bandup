import { LoaderCircle, Play, Square, TriangleAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';
import type { VoiceSample } from '../hooks/use-voices';

/** Plays and stops the sample of one voice. */
export function PlayButton({
    sample,
    code,
    id = code,
    name,
    className,
}: {
    sample: VoiceSample;
    code: string;
    /** Tells it from other buttons for the same voice. */
    id?: string;
    name: string;
    className?: string;
}) {
    const t = useTranslations('speaking.voice');
    const state = sample.id === id ? sample.state : 'idle';
    const Icon = {
        idle: Play,
        loading: LoaderCircle,
        playing: Square,
        failed: TriangleAlert,
    }[state];
    return (
        <button
            type="button"
            aria-label={t(state === 'playing' ? 'stop' : 'play', { name })}
            aria-busy={state === 'loading'}
            title={state === 'failed' ? t('failed') : undefined}
            onClick={() => sample.toggle(code, id)}
            className={cn(
                'bg-skill-speaking focus-visible:ring-ring/50 relative z-10 grid size-11 shrink-0 place-items-center rounded-full text-white transition-[scale,background-color] duration-150 outline-none hover:brightness-110 focus-visible:ring-[3px] active:scale-95',
                state === 'failed' && 'bg-destructive',
                className,
            )}
        >
            <Icon
                aria-hidden
                className={cn(
                    'size-[1.125rem] fill-current',
                    state === 'idle' && 'translate-x-px',
                    (state === 'loading' || state === 'failed') && 'fill-none',
                    state === 'loading' &&
                        'animate-spin motion-reduce:animate-none',
                )}
            />
        </button>
    );
}
