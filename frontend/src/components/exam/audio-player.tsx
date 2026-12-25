import { Pause, Play, RotateCcw } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { Segments } from '@/components/segments';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { MediaScreen, type MediaKind } from './media-screen';
import { useRenewedMedia } from './use-renewed-media';

const rates = [0.75, 1, 1.25];
/** Kept for the next part, which has its own player. */
let lastRate = 1;
/** Two recordings at once are no use to anyone. */
let playing: HTMLMediaElement | null = null;

const clock = (seconds: number) =>
    [seconds / 60, seconds % 60]
        .map((value) => String(Math.floor(value)).padStart(2, '0'))
        .join(':');

/** The whole recording. A video shows its picture above the controls. */
export function AudioPlayer({
    kind = 'AUDIO',
    poster,
    covered,
    url,
    label,
    renew,
    startAt = 0,
    onLeave,
}: {
    kind?: MediaKind;
    poster?: string;
    covered?: boolean;
    url: string;
    label: string;
    renew: () => unknown;
    startAt?: number;
    /** Gets the place it had reached when the player leaves the page. */
    onLeave?: (seconds: number) => void;
}) {
    const t = useTranslations('practice.audio');
    const format = useFormatter();
    const audio = useRef<HTMLMediaElement>(null);
    // The browser forgets all of this when it loads a new link.
    const place = useRef(startAt);
    const [time, setTime] = useState(startAt);
    const [duration, setDuration] = useState(0);
    const [rate, setRate] = useState(lastRate);
    const [wanted, setWanted] = useState(false);
    const { broken, retry, onError } = useRenewedMedia(url, renew);

    const leave = useEffectEvent(() => onLeave?.(place.current));
    useEffect(() => () => leave(), []);

    function reach(seconds: number) {
        place.current = seconds;
        setTime(seconds);
    }
    function seek(seconds: number) {
        reach(seconds);
        audio.current!.currentTime = seconds;
    }
    function play() {
        setWanted(true);
        // A dead link reports itself through onError.
        audio.current!.play().catch(() => {});
    }

    return (
        <div
            role="group"
            aria-label={label}
            className="bg-card flex flex-wrap items-center gap-x-3 gap-y-1 rounded-3xl border p-3 shadow-sm sm:px-4"
        >
            {/* A picture has the row to itself. */}
            <div className={kind === 'VIDEO' ? 'basis-full' : 'contents'}>
                <MediaScreen
                    ref={audio}
                    kind={kind}
                    poster={poster}
                    covered={covered}
                    src={url}
                    onDurationChange={({ currentTarget }) => {
                        if (Number.isFinite(currentTarget.duration))
                            setDuration(currentTarget.duration);
                    }}
                    onLoadedMetadata={({ currentTarget }) => {
                        currentTarget.playbackRate = rate;
                        currentTarget.currentTime = place.current;
                        if (wanted) play();
                    }}
                    onTimeUpdate={({ currentTarget }) => {
                        // A new link reports the start before it has loaded.
                        if (currentTarget.readyState)
                            reach(currentTarget.currentTime);
                    }}
                    onPlay={({ currentTarget }) => {
                        if (playing !== currentTarget) playing?.pause();
                        playing = currentTarget;
                        setWanted(true);
                    }}
                    onPause={({ currentTarget }) => {
                        // Not the learner's doing: the link failed, and playing goes on with the next.
                        if (!currentTarget.error) setWanted(false);
                    }}
                    onError={onError}
                />
            </div>
            <Button
                size="icon"
                aria-label={t(wanted ? 'pause' : 'play')}
                onClick={() => {
                    if (!wanted) return play();
                    setWanted(false);
                    audio.current!.pause();
                }}
                className="order-1 size-12"
            >
                {wanted ? (
                    <Pause aria-hidden="true" />
                ) : (
                    <Play aria-hidden="true" className="translate-x-px" />
                )}
            </Button>
            <div className="order-2 grid min-w-0 flex-1 basis-[calc(100%-4rem)] grid-cols-2 items-center gap-x-3 font-mono text-sm tabular-nums sm:order-3 sm:basis-0 sm:grid-cols-[auto_1fr_auto]">
                <Slider
                    value={[time]}
                    max={Math.max(duration, time, 1)}
                    disabled={!duration}
                    onValueChange={([seconds]) => seek(seconds)}
                    thumbLabel={t('position')}
                    thumbText={t('at', {
                        minutes: Math.floor(time / 60),
                        seconds: Math.floor(time % 60),
                    })}
                    className="col-span-2 h-11 sm:order-2 sm:col-span-1"
                />
                <span aria-hidden="true" className="sm:order-1">
                    {clock(time)}
                </span>
                <span
                    aria-hidden="true"
                    className="text-muted-foreground justify-self-end sm:order-3"
                >
                    {duration ? clock(duration) : '--:--'}
                </span>
            </div>
            <Button
                variant="ghost"
                aria-label={t('back')}
                onClick={() => seek(Math.max(0, place.current - 5))}
                className="text-brand-text order-3 px-3 sm:order-2"
            >
                <RotateCcw aria-hidden="true" />
                {t('seconds')}
            </Button>
            <Segments
                label={t('speed')}
                value={String(rate)}
                onChange={(value) => {
                    lastRate = Number(value);
                    setRate(lastRate);
                    audio.current!.playbackRate = lastRate;
                }}
                items={rates.map((value) => ({
                    value: String(value),
                    text: `${format.number(value)}×`,
                }))}
                className="order-4 ml-auto"
            />
            {broken && (
                <p
                    role="alert"
                    className="text-destructive order-5 flex basis-full flex-wrap items-center justify-between gap-x-3 pl-1 text-sm font-bold"
                >
                    {t('broken')}
                    <Button variant="link" onClick={retry} className="px-2">
                        {t('retry')}
                    </Button>
                </p>
            )}
        </div>
    );
}
