'use client';

/** The mission "Hỏi cung Nam": a street to walk through, on a computer. */
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useSyncExternalStore } from 'react';
import { loadFont } from '@/features/town/engine/font';
import {
    readSupport,
    subscribeSupport,
    type Support,
} from '@/features/town/engine/support';
import { headingFont, signFamily } from '@/features/town/fonts';

const Game = dynamic(
    () =>
        Promise.all([import('./game'), loadFont(signFamily)]).then(
            ([game]) => game.Game,
        ),
    { ssr: false, loading: () => <Notice text="loading" /> },
);

function Notice({ text }: { text: 'loading' | 'needsComputer' }) {
    const t = useTranslations('journey.street');
    return (
        <div className="flex h-full flex-col items-center justify-center gap-5 p-6 text-center text-xl font-semibold text-balance">
            <p role="status">{t(text)}</p>
            {text === 'needsComputer' && (
                <Link
                    href="/journey/detective-town"
                    className="underline underline-offset-4"
                >
                    {t('back')}
                </Link>
            )}
        </div>
    );
}

/** Below this the words would cover the street. */
const wide = () => matchMedia('(min-width: 800px) and (min-height: 480px)');
const read = (): Support => (wide().matches ? readSupport() : 'no-mouse');
function subscribe(onChange: () => void) {
    const stop = subscribeSupport(onChange);
    const query = wide();
    query.addEventListener('change', onChange);
    return () => {
        stop();
        query.removeEventListener('change', onChange);
    };
}

export function Street() {
    const t = useTranslations('journey.street');
    const support = useSyncExternalStore<Support>(
        subscribe,
        read,
        () => 'checking',
    );
    return (
        <main
            className={`${headingFont} fixed inset-0 overflow-hidden bg-[#2b2350] text-[#fff4e6] select-none`}
        >
            <h1 className="sr-only">{t('title')}</h1>
            {support === 'ok' ? (
                <Game />
            ) : (
                <Notice
                    text={support === 'checking' ? 'loading' : 'needsComputer'}
                />
            )}
        </main>
    );
}
