import { ZoomIn, ZoomOut } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Image from 'next/image';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { useRenewedMedia } from './use-renewed-media';

type Size = { width: number; height: number };

/** A picture of a paper. Opens to nearly the whole screen, and there to its real size. */
export function Picture({
    url,
    renew,
    tall = false,
}: {
    url: string;
    /** Its link stops working after an hour, then this gets another. */
    renew: () => unknown;
    /** As large as the column allows. */
    tall?: boolean;
}) {
    const t = useTranslations('content.media');
    const { onError } = useRenewedMedia(url, renew);
    return (
        <Dialog>
            <DialogTrigger
                aria-label={t('zoom')}
                className="focus-visible:ring-ring/50 block w-fit max-w-full cursor-zoom-in justify-self-start rounded-2xl outline-none focus-visible:ring-[3px]"
            >
                <Image
                    unoptimized
                    src={url}
                    alt={t('alt')}
                    width={0}
                    height={0}
                    onError={onError}
                    className={cn(
                        'h-auto w-auto max-w-full rounded-2xl',
                        !tall && 'max-h-96',
                    )}
                />
            </DialogTrigger>
            <DialogContent
                closeLabel={t('close')}
                aria-describedby={undefined}
                className="h-[calc(100dvh-2rem)] max-h-none grid-rows-[auto_minmax(0,1fr)] gap-0 overflow-hidden p-0 sm:max-w-[calc(100%-2rem)] sm:p-0"
            >
                <Large url={url} onError={onError} />
            </DialogContent>
        </Dialog>
    );
}

function Large({ url, onError }: { url: string; onError: () => void }) {
    const t = useTranslations('content.media');
    const [frame, setFrame] = useState<HTMLDivElement | null>(null);
    const [room, setRoom] = useState<Size>();
    const [real, setReal] = useState<Size>();
    const [zoomed, zoom] = useState(false);
    useEffect(() => {
        if (!frame) return;
        const measure = () =>
            setRoom({ width: frame.offsetWidth, height: frame.offsetHeight });
        measure();
        const resized = new ResizeObserver(measure);
        resized.observe(frame);
        return () => resized.disconnect();
    }, [frame]);
    // One that fits already has nothing more to show.
    const larger =
        !!room &&
        !!real &&
        (real.width > room.width || real.height > room.height);
    const large = larger && zoomed;
    return (
        <>
            <div className="flex min-h-17 items-center gap-2 border-b py-3 pr-16 pl-4">
                <DialogTitle className="min-w-0 flex-1 truncate pr-0 text-lg">
                    {t('alt')}
                </DialogTitle>
                {larger && (
                    <Button
                        variant="ghost"
                        size="icon"
                        aria-label={t('realSize')}
                        title={t('realSize')}
                        aria-pressed={large}
                        onClick={() => zoom(!large)}
                    >
                        {large ? (
                            <ZoomOut aria-hidden="true" className="size-5" />
                        ) : (
                            <ZoomIn aria-hidden="true" className="size-5" />
                        )}
                    </Button>
                )}
            </div>
            <div
                ref={setFrame}
                role="group"
                aria-label={t('alt')}
                // The arrow keys move a picture that is larger than its frame.
                tabIndex={large ? 0 : undefined}
                className="focus-visible:ring-ring/50 overflow-auto overscroll-contain outline-none focus-visible:ring-[3px] focus-visible:ring-inset"
            >
                <Image
                    unoptimized
                    src={url}
                    alt=""
                    width={0}
                    height={0}
                    onError={onError}
                    onLoad={({ currentTarget }) =>
                        setReal({
                            width: currentTarget.naturalWidth,
                            height: currentTarget.naturalHeight,
                        })
                    }
                    className={
                        large
                            ? 'mx-auto h-auto w-auto max-w-none'
                            : 'size-full object-contain'
                    }
                />
            </div>
        </>
    );
}
