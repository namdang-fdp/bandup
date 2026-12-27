'use client';

import type { AvaturnSDK } from '@avaturn/sdk';
import { LoaderCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { FormError } from '@/components/form-error';
import { Button } from '@/components/ui/button';

/** The project of BandUp at Avaturn. */
const AVATURN = 'https://bandup.avaturn.dev';

export type Exported = { url: string; canSpeak: boolean };

/** The editor of Avaturn, from three photos to a face. It runs on their site, in a frame. */
export function Avaturn({ onExport }: { onExport: (made: Exported) => void }) {
    const t = useTranslations('speaking.examiners.avaturn');
    const place = useRef<HTMLDivElement>(null);
    const [state, setState] = useState<'loading' | 'ready' | 'failed'>(
        'loading',
    );
    const [attempt, setAttempt] = useState(0);
    const latest = useRef({ onExport, title: t('frame') });
    useEffect(() => {
        latest.current = { onExport, title: t('frame') };
    });

    useEffect(() => {
        const element = place.current!;
        let here = true;
        let sdk: AvaturnSDK | undefined;
        const frame = () => element.querySelector('iframe');
        // The SDK looks only at a name inside the message, which any window could send.
        const guard = (event: MessageEvent<{ source?: unknown } | null>) => {
            if (event.data?.source !== 'v1.avaturn-sdk-server') return;
            if (
                event.origin !== AVATURN ||
                event.source !== frame()?.contentWindow
            )
                event.stopImmediatePropagation();
        };
        window.addEventListener('message', guard, true);
        const named = new MutationObserver(() => {
            const found = frame();
            if (found) found.title = latest.current.title;
        });
        named.observe(element, { childList: true });
        import('@avaturn/sdk')
            .then(async ({ AvaturnSDK }) => {
                if (!here) return;
                sdk = new AvaturnSDK();
                sdk.on('export', ({ url, avatarSupportsFaceAnimations }) => {
                    if (here)
                        latest.current.onExport({
                            url,
                            canSpeak: avatarSupportsFaceAnimations,
                        });
                });
                await sdk.init(element, {
                    url: AVATURN,
                    iframeClassName: 'size-full border-0',
                });
                if (here) setState('ready');
            })
            .catch(() => here && setState('failed'));
        return () => {
            here = false;
            sdk?.destroy();
            named.disconnect();
            window.removeEventListener('message', guard, true);
            // The frame holds the camera, and the SDK leaves it behind.
            element.replaceChildren();
        };
    }, [attempt]);

    return (
        <div className="relative overflow-hidden rounded-2xl border">
            <div ref={place} className="bg-muted h-[70svh] min-h-[30rem]" />
            {state !== 'ready' && (
                <div
                    role="status"
                    className="bg-card absolute inset-0 grid place-content-center justify-items-center gap-4 p-6 text-center"
                >
                    {state === 'loading' ? (
                        <>
                            <LoaderCircle
                                aria-hidden
                                className="text-skill-speaking size-8 animate-spin motion-reduce:animate-none"
                            />
                            <p className="font-bold">{t('loading')}</p>
                        </>
                    ) : (
                        <>
                            <FormError>{t('failed')}</FormError>
                            <Button
                                variant="outline"
                                onClick={() => {
                                    setState('loading');
                                    setAttempt(attempt + 1);
                                }}
                            >
                                {t('retry')}
                            </Button>
                        </>
                    )}
                </div>
            )}
        </div>
    );
}
