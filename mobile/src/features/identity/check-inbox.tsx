import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslations } from 'use-intl';
import { Button } from '~/components/button';
import { FormError } from '~/components/form-error';
import { Text } from '~/components/text';
import { toast } from '~/components/toast';
import { resendVerification } from './api';
import { AuthScreen } from './auth-screen';
import { useAuthAction } from './use-auth-action';

const pause = 60;

/** The link in the mail opens the browser, so the learner comes back here to sign in. */
export function CheckInbox({
    email,
    onEdit,
}: {
    email: string;
    onEdit: () => void;
}) {
    const t = useTranslations();
    const router = useRouter();
    const [wait, setWait] = useState(pause);
    const action = useAuthAction(resendVerification, () => {
        setWait(pause);
        toast({
            title: t('identity.toast.emailSent.title'),
            text: t('identity.toast.emailSent.text'),
        });
    });
    const waiting = wait > 0;
    useEffect(() => {
        if (!waiting) return;
        const timer = setInterval(() => setWait((left) => left - 1), 1000);
        return () => clearInterval(timer);
    }, [waiting]);
    return (
        <AuthScreen
            greeting="verify"
            title={t('identity.checkInbox')}
            description={t.rich('identity.checkInboxText', {
                email,
                b: (text) => <Text variant="strong">{text}</Text>,
            })}
        >
            <Text>{t('app.thenSignIn')}</Text>
            <Button onPress={() => router.dismissTo('/sign-in')}>
                {t('identity.signIn')}
            </Button>
            <FormError>{action.message}</FormError>
            <Button
                variant="secondary"
                disabled={waiting || action.limited}
                busy={action.busy}
                onPress={() => action.run(email)}
            >
                {waiting
                    ? t('identity.resendIn', { seconds: wait })
                    : t('identity.resendEmail')}
            </Button>
            <Button variant="link" onPress={onEdit}>
                {t('identity.wrongAddress')}
            </Button>
        </AuthScreen>
    );
}
