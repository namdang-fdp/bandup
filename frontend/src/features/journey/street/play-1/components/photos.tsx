import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { plate } from '@/features/town/components/plate';
import { NAMES } from '../../../data/cast';
import { Key } from '../../components/key';
import { useFrames } from '../../hooks/use-frames';
import { sentence } from '../../logic/sentence';
import { stepOf, type PhotoId } from '../data/talk';
import type { Photo } from '../engine/photos';
import type { ParcelRun } from '../engine/run';
import { CLOSE } from '../logic/finder';
import { IN_PHOTO } from '../logic/game';
import { useMeanings } from '../../hooks/use-meanings';
import { usePhotos } from './use-run';

/** The old photo lies over the street while you hold up the phone. */
export function Finder({ run }: { run: ParcelRun }) {
    const t = useTranslations('journey.street.parcel');
    const { then } = usePhotos(run);
    const box = useRef<HTMLDivElement>(null);
    const frame = useRef<HTMLDivElement>(null);
    const keys = useRef<HTMLParagraphElement>(null);
    useFrames(() => {
        const { finder } = run;
        if (!box.current || !frame.current) return;
        box.current.style.opacity = finder?.ghost ? '1' : '0';
        const fit = finder?.fit ?? 0;
        frame.current.style.borderColor =
            fit > CLOSE ? '#4fe0b5' : fit > 0.7 ? '#fbd452' : '#fff4e6';
        for (const key of keys.current?.querySelectorAll('kbd') ?? [])
            key.toggleAttribute(
                'data-press',
                !!finder?.leads?.[key.textContent as 'A' | 'D' | 'W' | 'S'],
            );
    });
    return (
        <div ref={box} className="pointer-events-none absolute inset-0 z-[5]">
            {then && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                    src={then.url}
                    alt=""
                    className="absolute inset-0 size-full opacity-50"
                />
            )}
            <div
                ref={frame}
                className="absolute inset-3 rounded-3xl border-[6px]"
            />
            <p
                ref={keys}
                data-written
                // The key that helps is pink and larger.
                className={`${plate} absolute bottom-10 left-1/2 flex -translate-x-1/2 items-center gap-2.5 bg-[#fbd452] px-5 py-3 text-xl text-[#351d2d] [&_kbd]:h-9 [&_kbd]:min-w-9 [&_kbd]:text-lg [&_kbd]:transition-transform [&_kbd[data-press]]:scale-125 [&_kbd[data-press]]:bg-[#ba4374] [&_kbd[data-press]]:text-white`}
            >
                <Key>A</Key>
                <Key>D</Key> {t('turn')}
                <span className="w-2" />
                <Key>W</Key>
                <Key>S</Key> {t('lift')}
            </p>
        </div>
    );
}

/** How near a click must be, as a part of the width. */
const NEAR = 0.085;
/** Both photos side by side: click what 8:05 can tell. */
export function Compare({
    run,
    asking,
    onFind,
    onMiss,
}: {
    run: ParcelRun;
    asking: boolean;
    onFind: (id: PhotoId) => void;
    onMiss: () => void;
}) {
    const t = useTranslations('journey.street.parcel');
    const photos = usePhotos(run);
    const meanings = useMeanings();
    const [missed, setMissed] = useState<{ x: number; y: number; n: number }>();
    const left = IN_PHOTO.filter((id) => !run.game.solved.includes(id));
    /** After a while the rest shines. */
    const [hint, setHint] = useState(false);
    useEffect(() => {
        if (asking) return;
        const timer = setTimeout(() => setHint(true), 9000);
        return () => {
            clearTimeout(timer);
            setHint(false);
        };
    }, [asking, left.length]);

    function click(photo: Photo, event: React.MouseEvent<HTMLElement>) {
        // A key on one of the spots is a click without a place.
        if (asking || event.target !== event.currentTarget) return;
        const box = event.currentTarget.getBoundingClientRect();
        const x = (event.clientX - box.left) / box.width;
        const y = (event.clientY - box.top) / box.height;
        const hit = left.find((id) => {
            const spot = photo.spots[id];
            // Anywhere on the wet road in front
            if (id === 'ground' && y > 0.7 && x > 0.2) return true;
            return Math.hypot(spot.x - x, (spot.y - y) / photo.aspect) < NEAR;
        });
        if (hit) return onFind(hit);
        setMissed({ x, y, n: (missed?.n ?? 0) + 1 });
        onMiss();
    }
    return (
        <div
            className={`absolute inset-x-4 top-20 bottom-4 z-[15] grid content-start justify-center gap-3 ${asking ? 'grid-cols-[min(46%,calc((100vh-20rem)*1.5))_min(46%,calc((100vh-20rem)*1.5))]' : 'grid-cols-[min(49%,calc((100vh-14rem)*1.6))_min(49%,calc((100vh-14rem)*1.6))]'}`}
        >
            {(['then', 'now'] as const).map((kind) => {
                const photo = photos[kind];
                return (
                    <figure
                        key={kind}
                        data-written
                        className={`${plate} journey-pop h-fit bg-[#fffaf7] p-2 pb-1.5 text-[#351d2d] ${kind === 'then' ? 'rotate-[-0.6deg]' : 'rotate-[0.6deg]'}`}
                    >
                        {photo && (
                            <div
                                className="relative cursor-crosshair overflow-hidden bg-cover"
                                style={{
                                    aspectRatio: photo.aspect,
                                    backgroundImage: `url(${photo.url})`,
                                }}
                                onClick={(event) => click(photo, event)}
                            >
                                {IN_PHOTO.map((id, n) => {
                                    const { x, y } = photo.spots[id];
                                    const found = !left.includes(id);
                                    return (
                                        <button
                                            key={id}
                                            type="button"
                                            disabled={found || asking}
                                            aria-label={t('spot', { n: n + 1 })}
                                            onClick={() => onFind(id)}
                                            className={`absolute aspect-square w-[15%] -translate-1/2 cursor-crosshair rounded-full border-4 outline-none focus-visible:border-[#fbd452] ${found ? 'border-[#4fe0b5]' : hint && kind === 'then' ? 'border-[#fbd452]/80 motion-safe:animate-pulse' : 'border-transparent'}`}
                                            style={{
                                                left: `${x * 100}%`,
                                                top: `${y * 100}%`,
                                            }}
                                        />
                                    );
                                })}
                                {missed && kind === 'then' && (
                                    <span
                                        key={missed.n}
                                        aria-hidden
                                        className="journey-pop pointer-events-none absolute -translate-1/2 text-4xl text-[#fff4e6]"
                                        style={{
                                            left: `${missed.x * 100}%`,
                                            top: `${missed.y * 100}%`,
                                        }}
                                    >
                                        ?
                                    </span>
                                )}
                            </div>
                        )}
                        <figcaption className="pt-1.5 text-center text-lg">
                            {t(kind)}
                        </figcaption>
                    </figure>
                );
            })}
            {run.slip && (
                <p
                    key={run.slip.text}
                    role="status"
                    data-written
                    className={`${plate} journey-pop absolute bottom-40 left-1/2 w-max max-w-xl -translate-x-1/2 bg-white px-3 py-2 text-lg leading-snug text-[#351d2d]`}
                >
                    <span className="mr-1.5 text-sm text-[#ba4374]">
                        {NAMES.shop}
                    </span>
                    {run.slip.reply.en}
                    {meanings && (
                        <span lang="vi" className="block text-base font-medium">
                            {run.slip.reply.vi}
                        </span>
                    )}
                </p>
            )}
            <ul className="col-span-2 flex flex-wrap justify-center gap-2 text-[#351d2d]">
                {IN_PHOTO.filter((id) => !left.includes(id)).map((id) => (
                    <li
                        key={id}
                        className={`${plate} journey-pop bg-[#bfe5df] px-3 py-2 text-base`}
                    >
                        {sentence(stepOf(id), stepOf(id).answer)}
                    </li>
                ))}
            </ul>
        </div>
    );
}
