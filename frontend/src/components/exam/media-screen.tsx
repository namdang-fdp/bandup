import { EyeOff } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ComponentProps, Ref } from 'react';

export type MediaKind = 'AUDIO' | 'VIDEO';

/** The recording itself, without controls: the browser's own would show what `covered` hides. */
export function MediaScreen({
    ref,
    kind,
    poster,
    covered = false,
    ...props
}: Omit<ComponentProps<'video'>, 'ref'> & {
    ref: Ref<HTMLMediaElement>;
    kind: MediaKind;
    /** Hides the lower part, where the words are printed in the picture. */
    covered?: boolean;
}) {
    const t = useTranslations('practice.player');
    if (kind === 'AUDIO')
        return <audio ref={ref} preload="metadata" {...props} />;
    return (
        // Narrow enough to leave room for typing, and never cropped: that could move the words
        // out from under the cover.
        <div className="relative mx-auto aspect-video w-full max-w-[calc(40dvh*16/9)] overflow-hidden rounded-3xl bg-black">
            <video
                ref={ref as Ref<HTMLVideoElement>}
                preload="metadata"
                playsInline
                disablePictureInPicture
                disableRemotePlayback
                poster={poster}
                className="size-full object-contain"
                {...props}
            />
            {covered && (
                <p className="bg-foreground absolute inset-x-0 bottom-0 flex h-1/5 items-center justify-center gap-2 px-3 text-sm font-bold text-white">
                    <EyeOff aria-hidden="true" className="size-4" />
                    {t('covered')}
                </p>
            )}
        </div>
    );
}
