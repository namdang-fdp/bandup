'use client';

/** A chapter of a world: a place to walk through, on a computer. */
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
import { worldOf } from '../../worlds';
import { addressOf, type World } from '../../worlds/world';

const Game = dynamic(() => import('./game').then((game) => game.StreetGame), {
    ssr: false,
    loading: () => <Notice text="loading" />,
});

/** Loaded once: `use` wants the same promise every time. */
const loaded = new Map<string, Promise<Chapter>>();
function load(world: World, id: string) {
    const key = `${world.id}/${id}`;
    const old = loaded.get(key);
    if (old) return old;
    const next = Promise.all([
        world.chapters[id]!.load(),
        loadFont(signFamily),
    ]).then(([{ chapter }]) => chapter);
    loaded.set(key, next);
    return next;
}
function Loaded({
    world,
    id,
    small,
}: {
    world: World;
    id: string;
    small: boolean;
}) {
    return <Game world={world} chapter={use(load(world, id))} small={small} />;
}

function Notice({
    text,
    map = '/',
}: {
    text: 'loading' | 'needsComputer';
    map?: string;
}) {
    const t = useTranslations('journey.street');
    return (
        <div className="flex h-full flex-col items-center justify-center gap-5 p-6 text-center text-xl font-semibold text-balance">
            <p role="status">{t(text)}</p>
            {text === 'needsComputer' && (
                <Link href={map} className="underline underline-offset-4">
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

/** `of` is one of `WORLDS`, `id` one of its chapters. */
export function Street({ of, id }: { of: string; id: string }) {
    const world = worldOf(of)!;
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
            <h1 className="sr-only">{world.chapters[id]!.title[locale]}</h1>
            {runs ? (
                <Suspense fallback={<Notice text="loading" />}>
                    <Loaded world={world} id={id} small={!fits} />
                </Suspense>
            ) : (
                <Notice
                    map={addressOf(world)}
                    text={support === 'checking' ? 'loading' : 'needsComputer'}
                />
            )}
        </main>
    );
}
