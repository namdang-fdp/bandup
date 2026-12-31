import { getTranslations } from 'next-intl/server';
import { getProviders } from '@/features/identity/api/server';
import { RegisterForm } from '@/features/identity/components/register-form';
import { identityFormTexts, inboxTexts } from '@/i18n/text-groups';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('identity'))('createAccount') };
}

export default async function Page() {
    return (
        <Texts
            names={[
                ...identityFormTexts,
                ...inboxTexts,
                'identity.invalidProof',
                'identity.signIn',
                'identity.orUseEmail',
                'identity.email',
                'identity.emailExample',
                'identity.password',
                'identity.passwordExample',
                'identity.createAccount',
                'identity.signUpHint',
                'identity.creatingAccount',
                'identity.haveAccount',
                'identity.displayName',
                'identity.nameExample',
                'identity.toast',
            ]}
        >
            <RegisterForm providers={await getProviders()} />
        </Texts>
    );
}
