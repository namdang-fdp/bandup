import { getTranslations } from 'next-intl/server';
import { PermissionGate } from '@/features/identity/components/permission-gate';
import { DeckQueue } from '@/features/vocabulary/components/deck-queue';

export async function generateMetadata() {
    return { title: (await getTranslations('vocabulary'))('review.title') };
}

export default function Page() {
    return (
        <PermissionGate permission="content:review">
            <DeckQueue />
        </PermissionGate>
    );
}
