import { getTranslations } from 'next-intl/server';
import { TestReview } from '@/features/content/components/test-review';
import { PackageReading } from './package-reading';
import { PermissionGate } from '@/features/identity/components/permission-gate';

export async function generateMetadata() {
    return { title: (await getTranslations('content'))('review.title') };
}

export default async function Page({
    params,
    searchParams,
}: {
    params: Promise<{ id: string }>;
    searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
    const { id } = await params;
    const { package: packageId, item: itemId } = await searchParams;
    return (
        <PermissionGate permission="content:review">
            {typeof packageId === 'string' && typeof itemId === 'string' ? (
                <PackageReading
                    key={itemId}
                    id={id}
                    packageId={packageId}
                    itemId={itemId}
                />
            ) : (
                <TestReview id={id} />
            )}
        </PermissionGate>
    );
}
