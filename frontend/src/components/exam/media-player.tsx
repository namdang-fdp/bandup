import { useTranslations } from 'next-intl';
import Image from 'next/image';
import type { components } from '@/lib/api/schema';
import { useRenewedMedia } from './use-renewed-media';

/** Plays or shows one file. Its link stops working after an hour, then `renew` gets another. */
export function MediaPlayer({
    kind,
    url,
    label,
    renew,
}: {
    kind: components['schemas']['CreateUploadRequest']['kind'];
    url: string;
    label?: string;
    renew: () => unknown;
}) {
    const t = useTranslations('content.media');
    const { onError } = useRenewedMedia(url, renew);
    const file =
        kind === 'AUDIO' ? (
            <audio
                controls
                preload="metadata"
                src={url}
                aria-label={label ?? t('audio')}
                onError={onError}
                className="h-11 w-full min-w-0"
            />
        ) : (
            <Image
                unoptimized
                src={url}
                alt={t('alt')}
                width={0}
                height={0}
                onError={onError}
                className="h-auto max-h-96 w-auto max-w-full rounded-2xl"
            />
        );
    // Learners meet it in lists only, so whoever checks the test is told what it is.
    return kind === 'COVER' ? (
        <figure className="grid gap-1.5">
            <figcaption className="text-sm font-bold">{t('cover')}</figcaption>
            {file}
        </figure>
    ) : (
        file
    );
}
