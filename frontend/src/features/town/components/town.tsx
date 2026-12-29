'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useSyncExternalStore } from 'react';
import { loadFont } from '../engine/font';
import { readSupport, subscribeSupport, type Support } from '../engine/support';
import { headingFont, signFamily } from '../fonts';

const Scene = dynamic(
    () =>
        Promise.all([import('./scene'), loadFont(signFamily)]).then(
            ([scene]) => scene.Scene,
        ),
    { ssr: false, loading: () => <Notice text="loading" /> },
);

function Notice({ text }: { text: 'loading' | 'needMouse' | 'needWebgl' }) {
    const t = useTranslations('town');
    return (
        <div className="flex h-full flex-col items-center justify-center gap-5 p-6 text-center text-xl font-semibold text-balance">
            <p role="status">{t(text)}</p>
            {text !== 'loading' && (
                <Link href="/" className="underline underline-offset-4">
                    {t('leave')}
                </Link>
            )}
        </div>
    );
}

export function Town({ signedIn = false }: { signedIn?: boolean }) {
    const support = useSyncExternalStore<Support>(
        subscribeSupport,
        readSupport,
        () => 'checking',
    );
    return (
        <main
            className={`${headingFont} fixed inset-0 overflow-hidden bg-[#f9d3de] text-[#351d2d]`}
        >
            {support === 'ok' && <Scene signedIn={signedIn} />}
            {support === 'checking' && <Notice text="loading" />}
            {support === 'no-mouse' && <Notice text="needMouse" />}
            {support === 'no-webgl' && <Notice text="needWebgl" />}
        </main>
    );
}
