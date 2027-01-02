import { useState } from 'react';
import { useTranslations } from 'use-intl';
import { resendVerification } from '~/features/identity/api';
import { AuthScreen } from '~/features/identity/auth-screen';
import { CheckInbox } from '~/features/identity/check-inbox';
import { EmailForm } from '~/features/identity/email-form';
import { useAuthAction } from '~/features/identity/use-auth-action';

export default function VerifyEmail() {
    const t = useTranslations('identity');
    const [sentTo, setSentTo] = useState('');
    const action = useAuthAction(resendVerification, (_, email) =>
        setSentTo(email),
    );
    if (sentTo)
        return <CheckInbox email={sentTo} onEdit={() => setSentTo('')} />;
    return (
        <AuthScreen
            greeting="verify"
            title={t('emailResult.request.title')}
            description={t('emailResult.request.text')}
        >
            <EmailForm action={action} submitLabel={t('sendVerification')} />
        </AuthScreen>
    );
}
