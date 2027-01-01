'use client';

/** Map 5, "Thành Phố Thám Tử": the comic, then the island with its nine places. */
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ROUTES } from '../data/map';
import { loadPlaces } from '../logic/places';
import { load, save } from '../logic/progress';
import { Comic } from './comic';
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
    const [progress, setProgress] = useState(load);
    const [done] = useState(() => loadPlaces().done);
    return (
        <>
            <h1 className="sr-only">{t('title')}</h1>
            {progress.introSeen ? (
                <Island done={done} onOpen={(id) => router.push(ROUTES[id]!)} />
            ) : (
                <Comic
                    onDone={() => {
                        const now = { ...progress, introSeen: true };
                        save(now);
                        setProgress(now);
                    }}
                />
            )}
        </>
    );
}
