import { getTranslations } from 'next-intl/server';
import { ConnectAi } from '@/features/identity/components/connect-ai';
import { identityFormTexts } from '@/i18n/text-groups';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('identity.connect'))('title') };
}

export default function Page() {
    return (
        <Texts
            names={[
                ...identityFormTexts,
                'identity.close',
                'identity.tokens',
                'identity.connect',
            ]}
        >
            <ConnectAi />
        </Texts>
    );
}
