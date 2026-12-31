import { getTranslations } from 'next-intl/server';
import { TwoFactorSetup } from '@/features/identity/components/two-factor-setup';
import { identityFormTexts, inboxTexts } from '@/i18n/text-groups';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('identity'))('setUpAgain') };
}

export default function Page() {
    return (
        <Texts
            names={[
                ...identityFormTexts,
                ...inboxTexts,
                'identity.emailResult',
                'identity.toast',
                'identity.*',
            ]}
        >
            <TwoFactorSetup />
        </Texts>
    );
}
