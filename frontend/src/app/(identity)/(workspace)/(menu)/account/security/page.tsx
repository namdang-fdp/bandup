import { getTranslations } from 'next-intl/server';
import { getProviders } from '@/features/identity/api/server';
import { Security } from '@/features/identity/components/security';
import { identityFormTexts } from '@/i18n/text-groups';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('identity'))('security') };
}

export default async function Page() {
    return (
        <Texts names={[...identityFormTexts, 'identity.*']}>
            <Security providers={await getProviders()} />
        </Texts>
    );
}
