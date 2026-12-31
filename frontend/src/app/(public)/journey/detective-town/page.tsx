import type { Metadata, Viewport } from 'next';
import { getTranslations } from 'next-intl/server';
import { PermissionGate } from '@/features/identity/components/permission-gate';
import { Journey } from '@/features/journey/components/journey';
import { Texts } from '@/i18n/texts';

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations('journey');
    // Nothing links here: the owner plays it first.
    return { title: t('title'), robots: { index: false, follow: false } };
}

// The keyboard of a phone makes the page smaller, so it never covers what is typed.
export const viewport: Viewport = { interactiveWidget: 'resizes-content' };

export default function Page() {
    const game = (
        <Texts names={['journey']}>
            <Journey />
        </Texts>
    );
    // A developer plays without the rest of the stack; a built site lets admins in.
    if (process.env.NODE_ENV === 'development') return game;
    return <PermissionGate permission="user:manage">{game}</PermissionGate>;
}
