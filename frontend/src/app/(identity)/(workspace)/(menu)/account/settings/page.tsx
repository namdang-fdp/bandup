import { getTranslations } from 'next-intl/server';
import { ProfileForm } from '@/features/identity/components/profile-form';
import { identityFormTexts } from '@/i18n/text-groups';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('identity'))('settings') };
}

export default function Page() {
    return (
        <Texts
            names={[
                ...identityFormTexts,
                'identity.cancel',
                'identity.saving',
                'identity.displayName',
                'identity.nameExample',
                'identity.personalDetails',
                'identity.personalDetailsText',
                'identity.explanationLanguage',
                'identity.explanationLanguageText',
                'identity.timeZone',
                'identity.timeZoneText',
                'identity.zones',
                'identity.unsavedChanges',
                'identity.saveChanges',
                'identity.publicPage',
            ]}
        >
            <ProfileForm />
        </Texts>
    );
}
