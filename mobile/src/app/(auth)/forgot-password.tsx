import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslations } from 'use-intl';
import { Button } from '~/components/button';
import { requestPasswordReset } from '~/features/identity/api';
import { AuthScreen } from '~/features/identity/auth-screen';
import { EmailForm } from '~/features/identity/email-form';
import { useAuthAction } from '~/features/identity/use-auth-action';

export default function ForgotPassword() {
    const t = useTranslations('identity');
    const router = useRouter();
    const [sentTo, setSentTo] = useState('');
    const action = useAuthAction(requestPasswordReset, (_, email) =>
        setSentTo(email),
    );
    if (sentTo)
        return (
            <AuthScreen
                greeting="forgot"
                title={t('checkInbox')}
                // The same words whether or not the account exists.
                description={t('resetSent', { email: sentTo })}
            >
                <Button onPress={() => router.back()}>
                    {t('backToSignIn')}
                </Button>
                <Button variant="link" onPress={() => setSentTo('')}>
                    {t('sendAgain')}
                </Button>
            </AuthScreen>
        );
    return (
        <AuthScreen
            greeting="forgot"
            title={t('forgotPasswordTitle')}
            description={t('forgotPasswordText')}
        >
            <EmailForm action={action} submitLabel={t('sendResetLink')} />
        </AuthScreen>
    );
}
