import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { QueueLive } from '@/features/speaking/queue/queue-live';
import { Town } from '@/features/town/components/town';
import { Texts } from '@/i18n/texts';
import { hasSessionCookie } from '@/lib/auth/session';

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations('town');
    // Nothing links here until the owner opens the alley.
    return { title: t('title'), robots: { index: false, follow: false } };
}

export default async function Page() {
    const signedIn = await hasSessionCookie();
    return (
        <Texts
            names={[
                'town',
                'speaking.queue',
                'community.failed',
                'community.gone',
                'room.toast',
                'room.report',
            ]}
        >
            <>
                <Town signedIn={signedIn} />
                {signedIn && <QueueLive />}
            </>
        </Texts>
    );
}
