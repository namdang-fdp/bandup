import { getTranslations } from 'next-intl/server';
import { ResetPasswordForm } from '@/features/identity/components/reset-password-form';
import { identityFormTexts } from '@/i18n/text-groups';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('identity'))('resetPassword') };
}

export default function Page() {
    return (
        <Texts
            names={[
                ...identityFormTexts,
                'identity.invalidProof',
                'identity.saving',
                'identity.signIn',
                'identity.passwordExample',
                'identity.resetPassword',
                'identity.resetPasswordText',
                'identity.newPassword',
                'identity.confirmPassword',
                'identity.confirmPasswordExample',
                'identity.savePassword',
                'identity.passwordSaved',
                'identity.passwordSavedText',
                'identity.resetLinkInvalid',
                'identity.resetLinkInvalidText',
                'identity.requestAnotherLink',
            ]}
        >
            <ResetPasswordForm />
        </Texts>
    );
}
