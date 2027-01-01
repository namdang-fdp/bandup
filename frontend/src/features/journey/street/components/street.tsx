'use client';

/** A chapter of Detective Town: a street to walk through, on a computer. */
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { Suspense, use, useState, useSyncExternalStore } from 'react';
import { loadFont } from '@/features/town/engine/font';
import {
    readSupport,
    subscribeSupport,
    type Support,
} from '@/features/town/engine/support';
import { headingFont, signFamily } from '@/features/town/fonts';
import type { Chapter } from '../chapter';
import { chapters } from '../chapters';

const Game = dynamic(() => import('./game').then((game) => game.StreetGame), {
    ssr: false,
    loading: () => <Notice text="loading" />,
});

/** Loaded once: `use` wants the same promise every time. */
const loaded = new Map<string, Promise<Chapter>>();
function load(id: string) {
    const old = loaded.get(id);
    if (old) return old;
    const next = Promise.all([chapters[id]!.load(), loadFont(signFamily)]).then(
        ([{ chapter }]) => chapter,
    );
    loaded.set(id, next);
    return next;
}
function Loaded({ id, small }: { id: string; small: boolean }) {
    return <Game chapter={use(load(id))} small={small} />;
}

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
function subscribeWide(onChange: () => void) {
    const query = wide();
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
}

/** `id` is one of `chapters`. */
export function Street({ id }: { id: string }) {
    const locale = useLocale() === 'en' ? 'en' : 'vi';
    const support = useSyncExternalStore<Support>(
        subscribeSupport,
        readSupport,
        () => 'checking',
    );
    const fits = useSyncExternalStore(
        subscribeWide,
        () => wide().matches,
        () => true,
    );
    // Once it runs it stays: a mouse that is pulled out must not end the game.
    const [runs, setRuns] = useState(false);
    if (support === 'ok' && !runs) setRuns(true);
    return (
        <main
            className={`${headingFont} fixed inset-0 overflow-hidden bg-[#2b2350] text-[#fff4e6] select-none`}
        >
            <h1 className="sr-only">{chapters[id]!.title[locale]}</h1>
            {runs ? (
                <Suspense fallback={<Notice text="loading" />}>
                    <Loaded id={id} small={!fits} />
                </Suspense>
            ) : (
                <Notice
                    text={support === 'checking' ? 'loading' : 'needsComputer'}
                />
            )}
        </main>
    );
}
