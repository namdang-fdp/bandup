import { getTranslations } from 'next-intl/server';
import { DeckReview } from '@/features/vocabulary/components/deck-review';
import { PermissionGate } from '@/features/identity/components/permission-gate';
import { PackageReading } from '../../package-reading';

export async function generateMetadata() {
    return { title: (await getTranslations('vocabulary.review'))('title') };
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
                <DeckReview id={id} />
            </PackageReading>
        </PermissionGate>
    );
}
