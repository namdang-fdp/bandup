import { getTranslations } from 'next-intl/server';
import { PermissionGate } from '@/features/identity/components/permission-gate';
import { DeckFlags } from '@/features/vocabulary/components/deck-flags';

export async function generateMetadata() {
    return { title: (await getTranslations('vocabulary'))('flags.title') };
}

export default function Page() {
    return (
        <PermissionGate permission="content:review">
            <DeckFlags />
        </PermissionGate>
    );
}
