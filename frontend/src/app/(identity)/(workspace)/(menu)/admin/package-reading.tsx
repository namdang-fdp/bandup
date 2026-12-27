'use client';

import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { ReadingContext } from '@/components/reading';
import { PackageBar } from '@/features/intake/components/package-bar';
import {
    useReviewPackage,
    useViewItem,
} from '@/features/intake/hooks/use-packages';
import { nextToRead, readingHref } from '@/features/intake/reading';

/** The page inside is read for a package when the address names one. */
export function PackageReading({
    query,
    children,
}: {
    query: Record<string, string | string[] | undefined>;
    children: ReactNode;
}) {
    const { package: packageId, item: itemId } = query;
    return typeof packageId === 'string' && typeof itemId === 'string' ? (
        <Within key={itemId} packageId={packageId} itemId={itemId}>
            {children}
        </Within>
    ) : (
        children
    );
}

function Within({
    packageId,
    itemId,
    children,
}: {
    packageId: string;
    itemId: string;
    children: ReactNode;
}) {
    const t = useTranslations('intake.review');
    const { data } = useReviewPackage(packageId);
    const view = useViewItem(packageId, itemId);
    const next = data && nextToRead(data, itemId);
    const home = `/admin/intake/${encodeURIComponent(packageId)}`;
    return (
        <ReadingContext
            value={{
                back: { href: home, text: t('back') },
                onward: (next && readingHref(data, next)) ?? home,
                bar: (
                    <PackageBar
                        packageId={packageId}
                        itemId={itemId}
                        error={view.error}
                    />
                ),
                onRead: view.mutate,
            }}
        >
            {children}
        </ReadingContext>
    );
}
