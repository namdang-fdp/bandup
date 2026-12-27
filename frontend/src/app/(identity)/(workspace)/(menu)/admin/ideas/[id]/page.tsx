import { getTranslations } from 'next-intl/server';
import { IdeaReview } from '@/features/vocabulary/components/idea-review';
import { PermissionGate } from '@/features/identity/components/permission-gate';
import { PackageReading } from '../../package-reading';

export async function generateMetadata() {
    return { title: (await getTranslations('ideas'))('review.title') };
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
        <PermissionGate permission="idea:manage">
            <PackageReading query={await searchParams}>
                <IdeaReview id={id} />
            </PackageReading>
        </PermissionGate>
    );
}
