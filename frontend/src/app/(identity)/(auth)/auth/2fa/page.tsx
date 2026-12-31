import { getTranslations } from 'next-intl/server';
import { TwoFactorForm } from '@/features/identity/components/two-factor-form';
import { identityFormTexts, inboxTexts } from '@/i18n/text-groups';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('identity'))('twoFactor') };
}

export default function Page() {
    return (
        <Texts
            names={[
                ...identityFormTexts,
                ...inboxTexts,
                'identity.invalidProof',
                'identity.checking',
                'identity.signIn',
                'identity.email',
                'identity.emailExample',
                'identity.sendVerification',
                'identity.backToSignIn',
                'identity.emailResult',
                'identity.twoFactor',
                'identity.twoFactorText',
                'identity.wrongCode',
                'identity.verify',
                'identity.backToAccount',
                'identity.toast',
            ]}
        >
            <TwoFactorForm />
        </Texts>
    );
}
