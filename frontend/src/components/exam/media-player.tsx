import { useTranslations } from 'next-intl';
import Image from 'next/image';
import { useRef } from 'react';
import type { components } from '@/lib/api/schema';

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
    renew: () => void;
}) {
    const t = useTranslations('content.media');
    const renewed = useRef(0);
    function onError() {
        // A file that is really broken fails again right away.
        if (Date.now() - renewed.current < 60_000) return;
        renewed.current = Date.now();
        renew();
    }
    return kind === 'AUDIO' ? (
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
}
