import { getTranslations } from 'next-intl/server';
import { ForgotPasswordForm } from '@/features/identity/components/forgot-password-form';
import { identityFormTexts, inboxTexts } from '@/i18n/text-groups';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return {
        title: (await getTranslations('identity'))('forgotPasswordTitle'),
    };
}

export default function Page() {
    return (
        <Texts
            names={[
                ...identityFormTexts,
                ...inboxTexts,
                'identity.invalidProof',
                'identity.signIn',
                'identity.email',
                'identity.emailExample',
                'identity.sendVerification',
                'identity.backToSignIn',
                'identity.emailResult',
                'identity.forgotPasswordTitle',
                'identity.forgotPasswordText',
                'identity.sendResetLink',
                'identity.resetSent',
                'identity.sendAgain',
                'identity.backToAccount',
                'identity.toast',
            ]}
        >
            <ForgotPasswordForm />
        </Texts>
    );
}
