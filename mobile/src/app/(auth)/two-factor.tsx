import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslations } from 'use-intl';
import { codeSchema } from '../../../../frontend/src/features/identity/schemas/identity';
import { Button } from '~/components/button';
import { FormError } from '~/components/form-error';
import { TextField } from '~/components/text-field';
import { verifyTwoFactor } from '~/features/identity/api';
import { AuthScreen } from '~/features/identity/auth-screen';
import { useAuthAction } from '~/features/identity/use-auth-action';
import { syncSignedIn } from '~/lib/api/client';
import { useForm } from '~/lib/use-form';

export default function TwoFactor() {
    const t = useTranslations('identity');
    const router = useRouter();
    const [backup, setBackup] = useState(false);
    const form = useForm(codeSchema, { code: '' });
    const action = useAuthAction(
        (code: string) =>
            verifyTwoFactor(code).catch((error) => {
                form.reset({ code: '' });
                throw error;
            }),
        syncSignedIn,
        t('wrongCode'),
    );
    const submit = form.submit(({ code }) => action.run(code));
    return (
        <AuthScreen
            greeting="twoFactor"
            title={t('twoFactor')}
            description={backup ? undefined : t('twoFactorText')}
        >
            <TextField
                key={String(backup)}
                autoFocus
                label={backup ? t('backupCode') : t('verificationCode')}
                value={form.values.code}
                error={
                    form.errors.code &&
                    t(`validation.${form.errors.code as 'code'}`)
                }
                onChangeText={(code) => {
                    form.set('code', code);
                    if (!backup && /^\d{6}$/.test(code)) void action.run(code);
                }}
                keyboardType={backup ? 'default' : 'number-pad'}
                autoCapitalize="none"
                autoComplete={backup ? 'off' : 'one-time-code'}
                autoCorrect={false}
                maxLength={backup ? undefined : 6}
                onSubmitEditing={submit}
                testID="code"
            />
            <FormError>{action.message}</FormError>
            <Button
                onPress={submit}
                busy={action.busy}
                disabled={action.limited}
            >
                {t('verify')}
            </Button>
            <Button
                variant="link"
                onPress={() => {
                    form.reset({ code: '' });
                    setBackup(!backup);
                }}
            >
                {backup ? t('useAuthenticatorApp') : t('useBackupCode')}
            </Button>
            <Button variant="link" onPress={() => router.back()}>
                {t('backToSignIn')}
            </Button>
        </AuthScreen>
    );
}
