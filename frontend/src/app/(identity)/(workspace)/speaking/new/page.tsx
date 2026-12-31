import { getTranslations } from 'next-intl/server';
import { NewSession } from '@/features/speaking/components/setup/flow';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('speaking'))('title') };
}

export default function Page() {
    return (
        <Texts
            names={[
                'content.helpAbout',
                'speaking.title',
                'speaking.setup',
                'speaking.voice',
                'speaking.rooms',
                'speaking.mic',
                'billing.claim',
            ]}
        >
            <NewSession />
        </Texts>
    );
}
