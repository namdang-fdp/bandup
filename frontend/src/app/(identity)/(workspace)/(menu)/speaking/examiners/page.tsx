import { getTranslations } from 'next-intl/server';
import { Examiners } from '@/features/speaking/components/examiners';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('speaking'))('examiners.title') };
}

export default function Page() {
    return (
        <Texts
            names={[
                'content.cancel',
                'content.helpAbout',
                'speaking.voice',
                'speaking.examiners',
            ]}
        >
            <Examiners />
        </Texts>
    );
}
