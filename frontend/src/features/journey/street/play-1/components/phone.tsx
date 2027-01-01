import { Link as LinkIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import type { HudProps } from '../../chapter';
import type { ParcelRun } from '../engine/run';
import { chatOf, type Message } from '../logic/chat';
import { useMeanings, usePhotos } from './use-run';

/** Milliseconds from one message to the next. */
const NEXT = 1100;

export function Bars({ n }: { n: number }) {
    const t = useTranslations('journey.street.parcel');
    return (
        <span
            role="img"
            aria-label={t('bars', { n })}
            className="flex h-5 items-end gap-[3px]"
        >
            {[1, 2, 3, 4].map((bar) => (
                <span
                    key={bar}
                    className={`w-1.5 rounded-[2px] ${bar <= n ? (n < 2 ? 'bg-[#ffb13d]' : 'bg-[#4fe0b5]') : 'bg-white/25'}`}
                    style={{ height: `${25 * bar}%` }}
                />
            ))}
        </span>
    );
}

/** Bu's phone in the corner: bars, and what you and the shop have written. */
export function Phone({ game }: Pick<HudProps<ParcelRun>, 'game'>) {
    const t = useTranslations('journey.street.parcel');
    const { run, noise, street } = game;
    const meanings = useMeanings();
    const list = chatOf(run.game, run.online, run.slip);
    /** How many you see already: one comes after the other. */
    const [seen, setSeen] = useState(list.length);
    const box = useRef<HTMLOListElement>(null);
    const face = useRef<HTMLDivElement>(null);
    const count = Math.min(seen, list.length);
    const arrives = useEffectEvent(() => {
        const next = list[count];
        setSeen(count + 1);
        noise.play(next.by === 'bu' ? 'sent' : 'message');
    });
    const more = count < list.length;
    const quick = more && list[count].by === 'bu';
    useEffect(() => {
        if (!more) return;
        const timer = setTimeout(() => arrives(), quick ? 60 : NEXT);
        return () => clearTimeout(timer);
    }, [more, quick, count]);
    const newest = list[count - 1]?.key;
    useEffect(() => {
        box.current?.scrollTo({ top: box.current.scrollHeight });
    }, [newest, meanings]);
    // The beeps, for the eyes
    useEffect(
        () =>
            street.listen(({ type }) => {
                if (type !== 'beep') return;
                face.current?.animate(
                    [
                        { boxShadow: '0 0 0 5px #4fe0b5' },
                        { boxShadow: '0 0 0 5px #4fe0b500' },
                    ],
                    { duration: 220 },
                );
            }),
        [street],
    );
    const { bars } = run;
    return (
        <div
            ref={face}
            role="group"
            aria-label={t('phone')}
            data-written
            className="absolute top-24 right-4 z-10 flex h-[min(21rem,calc(100%-17.5rem))] w-60 flex-col rounded-2xl border-[5px] border-[#351d2d] bg-[#efe3f2] text-[#351d2d] xl:h-[min(27rem,calc(100%-17.5rem))] xl:w-72"
        >
            <p className="flex items-center justify-between rounded-t-[10px] bg-[#351d2d] px-2.5 pt-1 pb-1.5 text-sm font-bold text-white">
                8:20
                <span className="flex items-center gap-2">
                    {bars < 2 && (
                        <span className="text-[#ffb13d]">{t('none')}</span>
                    )}
                    <Bars n={bars} />
                </span>
            </p>
            <ol
                ref={box}
                aria-live="polite"
                className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-hidden p-2"
            >
                {list.slice(0, count).map((message, i) => (
                    <Bubble
                        key={message.key}
                        message={message}
                        first={!i}
                        run={run}
                        meaning={meanings && !message.puzzle}
                    />
                ))}
            </ol>
        </div>
    );
}

function Bubble({
    message: { by, text, photo, link },
    first,
    run,
    meaning,
}: {
    message: Message;
    first: boolean;
    run: ParcelRun;
    meaning: boolean;
}) {
    const t = useTranslations('journey.street.parcel');
    const { then } = usePhotos(run);
    return (
        <li
            className={`journey-pop w-fit max-w-[88%] shrink-0 overflow-hidden rounded-xl border-2 border-[#351d2d] text-[15px] leading-tight font-semibold ${first ? 'mt-auto' : ''} ${by === 'bu' ? 'self-end bg-[#ffd3e0]' : by === 'app' ? 'self-center bg-[#fbd452]' : 'self-start bg-white'}`}
        >
            {photo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                    src={then?.url}
                    alt={t('photo')}
                    className={`aspect-video w-52 bg-[#2b2350] object-cover ${photo === 'blurred' ? 'scale-110 blur-[7px]' : ''}`}
                />
            ) : (
                <p className="px-2 py-1.5">
                    {text.en}
                    {meaning && text.vi && (
                        <span
                            lang="vi"
                            className="mt-0.5 block text-[13px] font-medium opacity-75"
                        >
                            {text.vi}
                        </span>
                    )}
                    {link && (
                        <span className="mt-1 flex items-center gap-1 text-[#2f63c9] underline underline-offset-2">
                            <LinkIcon aria-hidden className="size-3.5" />
                            {t('order')}
                        </span>
                    )}
                </p>
            )}
        </li>
    );
}
