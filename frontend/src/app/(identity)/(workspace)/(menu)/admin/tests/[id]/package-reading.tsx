'use client';

import { useTranslations } from 'next-intl';
import { TestReview } from '@/features/content/components/test-review';
import { PackageBar } from '@/features/intake/components/package-bar';
import {
    useReviewPackage,
    useViewItem,
} from '@/features/intake/hooks/use-packages';
import { nextToRead, readingHref } from '@/features/intake/reading';

/** A test that is read for its package. */
export function PackageReading({
    id,
    packageId,
    itemId,
}: {
    id: string;
    packageId: string;
    itemId: string;
}) {
    const t = useTranslations('intake.review');
    const { data } = useReviewPackage(packageId);
    const view = useViewItem(packageId, itemId);
    const next = data && nextToRead(data, itemId);
    const home = `/admin/intake/${encodeURIComponent(packageId)}`;
    return (
        <TestReview
            id={id}
            within={{
                back: { href: home, text: t('back') },
                onward: next ? readingHref(packageId, next) : home,
                bar: (
                    <PackageBar
                        packageId={packageId}
                        itemId={itemId}
                        error={view.error}
                    />
                ),
                onRead: view.mutate,
            }}
        />
    );
}
