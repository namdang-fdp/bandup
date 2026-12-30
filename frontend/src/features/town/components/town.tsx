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
const Bench = dynamic(() => import('./bench').then(({ Bench }) => Bench), {
    ssr: false,
    loading: () => <Notice text="loading" />,
});

type NoticeProps = {
    text: 'loading' | 'needMouse' | 'needWebgl';
    /** There is something else to do here after signing in. */
    visitor?: boolean;
};

function Notice({ text, visitor }: NoticeProps) {
    const t = useTranslations('town');
    return (
        <div className="flex h-full flex-col items-center justify-center gap-5 p-6 text-center text-xl font-semibold text-balance">
            <p role="status">{t(text)}</p>
            {visitor && (
                <Link
                    href="/auth/login"
                    className="underline underline-offset-4"
                >
                    {t('bench.signIn')}
                </Link>
            )}
            {text !== 'loading' && (
                <Link href="/" className="underline underline-offset-4">
                    {t('leave')}
                </Link>
            )}
        </div>
    );
}

/** What there is without a mouse or 3D. */
function Without({ text, signedIn }: NoticeProps & { signedIn: boolean }) {
    return signedIn ? (
        <Bench fallback={<Notice text={text} />} />
    ) : (
        <Notice text={text} visitor />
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
            {support === 'no-mouse' && (
                <Without text="needMouse" signedIn={signedIn} />
            )}
            {support === 'no-webgl' && (
                <Without text="needWebgl" signedIn={signedIn} />
            )}
        </main>
    );
}
