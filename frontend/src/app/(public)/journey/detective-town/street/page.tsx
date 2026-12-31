import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { PermissionGate } from '@/features/identity/components/permission-gate';
import { Street } from '@/features/journey/street/components/street';
import { Texts } from '@/i18n/texts';

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations('journey.street');
    // Nothing links here: the owner plays it first.
    return { title: t('title'), robots: { index: false, follow: false } };
}

export default function Page() {
    const game = (
        <Texts names={['journey.street']}>
            <Street />
        </Texts>
    );
    // A developer plays without the rest of the stack; a built site lets admins in.
    if (process.env.NODE_ENV === 'development') return game;
    return <PermissionGate permission="user:manage">{game}</PermissionGate>;
}
