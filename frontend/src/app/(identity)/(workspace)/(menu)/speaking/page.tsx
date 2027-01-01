import { getTranslations } from 'next-intl/server';
import { Home } from '@/features/speaking/components/home';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('speaking'))('title') };
}

export default function Page() {
    return (
        <Texts
            names={[
                'speaking.home',
                'shelf',
                'content.view.minutes',
                'content.list',
                'content.topic',
                'speaking.setup.claimTitle',
                'speaking.setup.claimText',
                'speaking.setup.usedTitle',
                'speaking.setup.usedText',
                'speaking.setup.lockedText',
                'speaking.setup.left',
                'speaking.setup.goal',
                'speaking.setup.plan',
                'speaking.setup.closedTitle',
                'speaking.setup.closedText',
                'speaking.history',
                'billing.claim',
            ]}
        >
            <Home />
        </Texts>
    );
}
