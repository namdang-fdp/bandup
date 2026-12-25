import { Pause, Play, RotateCcw, SkipBack, SkipForward } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import { Segments } from '@/components/segments';
import { Button } from '@/components/ui/button';
import type { SentencePlayer } from './use-sentence-player';

const rates = [0.75, 1, 1.25];

/** Plays, repeats and changes sentence. `onPrevious` and `onNext` are missing at either end. */
export function SentenceControls({
    player,
    onPrevious,
    onNext,
    replayKeys,
}: {
    player: SentencePlayer;
    onPrevious?: () => void;
    onNext?: () => void;
    /** The shortcut of the page for hearing it again, as in aria-keyshortcuts. */
    replayKeys?: string;
}) {
    const t = useTranslations('practice.player');
    const audio = useTranslations('practice.audio');
    const format = useFormatter();
    const { playing, broken, retry, play, toggle, rate, changeRate } = player;
    return (
        <div
            role="group"
            aria-label={t('label')}
            // Whoever is typing goes on typing, and the keyboard of a phone stays open.
            onMouseDown={(event) => event.preventDefault()}
            className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2"
        >
            <Button
                size="icon"
                variant="outline"
                aria-label={t('previous')}
                disabled={!onPrevious}
                onClick={onPrevious}
                className="size-11"
            >
                <SkipBack aria-hidden="true" />
            </Button>
            <Button
                size="icon"
                variant="outline"
                aria-label={t('replay')}
                aria-keyshortcuts={replayKeys}
                onClick={() => play()}
                className="size-11"
            >
                <RotateCcw aria-hidden="true" />
            </Button>
            <Button
                size="icon"
                aria-label={audio(playing ? 'pause' : 'play')}
                onClick={toggle}
                className="size-14"
            >
                {playing ? (
                    <Pause aria-hidden="true" className="size-6" />
                ) : (
                    <Play
                        aria-hidden="true"
                        className="size-6 translate-x-px"
                    />
                )}
            </Button>
            <Button
                size="icon"
                variant="outline"
                aria-label={t('next')}
                disabled={!onNext}
                onClick={onNext}
                className="size-11"
            >
                <SkipForward aria-hidden="true" />
            </Button>
            <Segments
                label={audio('speed')}
                value={String(rate)}
                onChange={(value) => changeRate(Number(value))}
                items={rates.map((value) => ({
                    value: String(value),
                    text: `${format.number(value)}×`,
                }))}
            />
            {broken && (
                <p
                    role="alert"
                    className="text-destructive flex basis-full flex-wrap items-center justify-center gap-x-3 text-sm font-bold"
                >
                    {t('broken')}
                    <Button variant="link" onClick={retry} className="px-2">
                        {audio('retry')}
                    </Button>
                </p>
            )}
        </div>
    );
}
