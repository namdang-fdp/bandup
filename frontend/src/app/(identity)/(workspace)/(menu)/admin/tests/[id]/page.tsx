import { getTranslations } from 'next-intl/server';
import { TestReview } from '@/features/content/components/test-review';
import { PermissionGate } from '@/features/identity/components/permission-gate';
import { PackageReading } from '../../package-reading';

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
    return (
        <PermissionGate permission="content:review">
            <PackageReading query={await searchParams}>
                <TestReview id={id} />
            </PackageReading>
        </PermissionGate>
    );
}
