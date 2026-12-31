import { getTranslations } from 'next-intl/server';
import { identityFormTexts } from '@/i18n/text-groups';
import { Texts } from '@/i18n/texts';
import { Welcome } from './welcome';

export async function generateMetadata() {
    return { title: (await getTranslations('welcome'))('name') };
}

export default function Page() {
    return (
        <Texts
            names={[
                ...identityFormTexts,
                'identity.saving',
                'identity.exam',
                'identity.examHint',
                'identity.targetLevel',
                'identity.targetBand',
                'identity.examDate',
                'identity.chooseDate',
                'identity.clearDate',
                'identity.zones',
                'engagement.goal',
                'engagement.reminder',
                'engagement.saving',
                'placement.test.starting',
                'placement.scores',
                'welcome',
            ]}
        >
            <Welcome />
        </Texts>
    );
}
