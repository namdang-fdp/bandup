import { useEffect, useRef } from 'react';
import { cn } from '@/lib/utils';
import { useCall } from '../stores/call';

/** A camera or a screen. The sound comes from somewhere else. */
export function CallPicture({
    media,
    label,
    mirrored,
    whole,
}: {
    media: MediaStreamTrack;
    label: string;
    /** People know themselves from the mirror. */
    mirrored?: boolean;
    /** Nothing of a screen may be cut off. */
    whole?: boolean;
}) {
    const video = useRef<HTMLVideoElement>(null);
    useEffect(() => {
        const player = video.current!;
        player.srcObject = new MediaStream([media]);
        void player.play().catch(() => {});
        return () => {
            player.srcObject = null;
        };
    }, [media]);
    return (
        <video
            ref={video}
            muted
            playsInline
            autoPlay
            disablePictureInPicture
            aria-label={label}
            className={cn(
                'absolute inset-0 size-full',
                whole ? 'object-contain' : 'object-cover',
                mirrored && '-scale-x-100',
            )}
        />
    );
}

/** Tells the call how wide a tile is while it can be seen, so only that is asked for. */
export function useShown(trackId: string | undefined) {
    const tile = useRef<HTMLDivElement>(null);
    useEffect(() => {
        const element = tile.current;
        if (!trackId || !element) return;
        const say = (width: number | null) => {
            const { shown } = useCall.getState();
            if ((shown[trackId] ?? null) === width) return;
            const next = { ...shown };
            if (width === null) delete next[trackId];
            else next[trackId] = width;
            useCall.setState({ shown: next });
        };
        let visible = false;
        const measure = () =>
            say(visible ? Math.round(element.clientWidth) : null);
        const seen = new IntersectionObserver(([entry]) => {
            visible = entry.isIntersecting;
            measure();
        });
        const sized = new ResizeObserver(measure);
        seen.observe(element);
        sized.observe(element);
        return () => {
            seen.disconnect();
            sized.disconnect();
            say(null);
        };
    }, [trackId]);
    return tile;
}
