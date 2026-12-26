import { getTranslations } from 'next-intl/server';
import { PermissionGate } from '@/features/identity/components/permission-gate';
import { PackageReview } from '@/features/intake/components/package-review';

export async function generateMetadata() {
    return { title: (await getTranslations('intake.review'))('title') };
}

export default async function Page({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;
    return (
        <PermissionGate permission="content:review">
            <PackageReview id={id} />
        </PermissionGate>
    );
}
