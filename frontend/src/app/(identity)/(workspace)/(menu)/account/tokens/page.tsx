import { getTranslations } from 'next-intl/server';
import { Tokens } from '@/features/identity/components/tokens';
import { identityFormTexts } from '@/i18n/text-groups';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('identity'))('tokens.title') };
}

export default function Page() {
    return (
        <Texts
            names={[
                ...identityFormTexts,
                'identity.close',
                'identity.cancel',
                'identity.tokens',
                'identity.connect.title',
            ]}
        >
            <Tokens />
        </Texts>
    );
}
