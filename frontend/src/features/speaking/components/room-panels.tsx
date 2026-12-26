import { Video, VideoOff } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import type { Exchange } from '../room/state';

/** Dark glass, so that the room stays what people look at. */
export const glass =
    'border border-white/12 bg-[#2a1622]/72 text-white shadow-lg backdrop-blur-xl';

/** What was said so far, both sides. */
export function Talked({
    talk,
    camera,
}: {
    talk: Exchange[];
    /** The picture of the camera needs the place below. */
    camera: boolean;
}) {
    const t = useTranslations('speaking.room');
    const box = useRef<HTMLDivElement>(null);
    const last = talk.at(-1);
    useEffect(() => {
        const element = box.current;
        if (element) element.scrollTop = element.scrollHeight;
    }, [talk.length, last?.heard]);
    return (
        <section
            aria-label={t('talk')}
            className={cn(
                glass,
                'animate-in fade-in slide-in-from-right-4 flex min-h-0 flex-col overflow-hidden rounded-3xl duration-200 max-md:max-h-[42svh] md:absolute md:top-0 md:right-4 md:w-[21rem]',
                camera ? 'md:bottom-[17.5rem]' : 'md:bottom-28',
            )}
        >
            <h2 className="px-5 pt-4 pb-2 font-sans text-base font-extrabold text-white">
                {t('talk')}
            </h2>
            <div
                ref={box}
                tabIndex={0}
                lang="en"
                className="grid min-h-0 content-start gap-3 overflow-y-auto px-5 pb-5 font-medium outline-none"
            >
                {talk.map(({ turn, take, text, heard }) => (
                    <div key={`${turn}.${take}`} className="grid gap-2">
                        <p className="rounded-2xl rounded-tl-md bg-white/12 px-3.5 py-2.5">
                            <span className="sr-only">
                                {t('examinerSays')}{' '}
                            </span>
                            {text}
                        </p>
                        {heard && (
                            <p className="bg-skill-speaking ml-6 rounded-2xl rounded-tr-md px-3.5 py-2.5">
                                <span className="sr-only">{t('youSaid')} </span>
                                {heard}
                            </p>
                        )}
                    </div>
                ))}
            </div>
        </section>
    );
}

/** The learner's own camera, like in a call. It never leaves this computer. */
export function SelfView({ onFail }: { onFail: () => void }) {
    const t = useTranslations('speaking.room');
    const video = useRef<HTMLVideoElement>(null);
    const [on, setOn] = useState(false);
    const failed = useRef(onFail);
    useEffect(() => {
        failed.current = onFail;
    });
    useEffect(() => {
        let here = true;
        let stream: MediaStream | undefined;
        navigator.mediaDevices
            .getUserMedia({ video: { width: 640, height: 480 } })
            .then((found) => {
                stream = found;
                if (!here) return found.getTracks().forEach((x) => x.stop());
                video.current!.srcObject = found;
                setOn(true);
                found.getVideoTracks()[0].onended = () => failed.current();
            })
            .catch(() => here && failed.current());
        return () => {
            here = false;
            stream?.getTracks().forEach((track) => track.stop());
        };
    }, []);
    const Icon = on ? Video : VideoOff;
    return (
        <figure
            className={cn(
                glass,
                'absolute top-16 right-3 z-10 aspect-[4/3] w-32 overflow-hidden rounded-2xl md:top-auto md:right-4 md:bottom-28 md:w-52 md:rounded-3xl',
            )}
        >
            <video
                ref={video}
                autoPlay
                muted
                playsInline
                aria-label={t('camera')}
                // Like a mirror: everything else looks wrong to people.
                className="size-full -scale-x-100 object-cover"
            />
            {!on && (
                <Icon
                    aria-hidden
                    className="absolute inset-0 m-auto size-6 text-white/60"
                />
            )}
        </figure>
    );
}
