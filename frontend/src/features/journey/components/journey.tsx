'use client';

/** Map 5, "Thành Phố Thám Tử": the island with its nine places. The film of each chapter tells the story. */
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ROUTES } from '../data/map';
import { loadPlaces } from '../logic/places';
import { Island } from './island';
import { Shell } from './shell';

export function Journey() {
    return (
        <Shell>
            <Town />
        </Shell>
    );
}

function Town() {
    const t = useTranslations('journey');
    const router = useRouter();
    const [done] = useState(() => loadPlaces().done);
    return (
        <>
            <h1 className="sr-only">{t('title')}</h1>
            <Island done={done} onOpen={(id) => router.push(ROUTES[id]!)} />
        </>
    );
}
