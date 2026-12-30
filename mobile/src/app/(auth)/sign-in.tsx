import { useRouter } from 'expo-router';
import { useRef, type ComponentRef } from 'react';
import type { TextInput } from 'react-native';
import { useTranslations } from 'use-intl';
import { loginSchema } from '../../../../frontend/src/features/identity/schemas/identity';
import { Button } from '~/components/button';
import { FormError } from '~/components/form-error';
import { TextField } from '~/components/text-field';
import { toast } from '~/components/toast';
import { signIn } from '~/features/identity/api';
import { AuthScreen } from '~/features/identity/auth-screen';
import { useAuthAction } from '~/features/identity/use-auth-action';
import { syncSignedIn } from '~/lib/api/client';
import { useForm } from '~/lib/use-form';

export default function SignIn() {
    const t = useTranslations('identity');
    const router = useRouter();
    const password = useRef<ComponentRef<typeof TextInput>>(null);
    const form = useForm(loginSchema, { email: '', password: '' });
    const action = useAuthAction(
        signIn,
        ({ twoFactorRequired, twoFactorSetupRequired }) => {
            if (twoFactorSetupRequired) return router.push('/set-up-again');
            if (twoFactorRequired) return router.push('/two-factor');
            syncSignedIn();
            toast({
                title: t('toast.signedIn.title'),
                text: t('toast.signedIn.text'),
            });
        },
        t('wrongCredentials'),
    );
    const submit = form.submit(action.run);
    const problem = (key?: string) => key && t(`validation.${key as 'email'}`);
    return (
        <AuthScreen
            greeting="login"
            title={t('signIn')}
            description={t('signInHint')}
        >
            <TextField
                label={t('email')}
                placeholder={t('emailExample')}
                value={form.values.email}
                error={problem(form.errors.email)}
                onChangeText={(text) => form.set('email', text.trim())}
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
                autoCorrect={false}
                returnKeyType="next"
                submitBehavior="submit"
                onSubmitEditing={() => password.current?.focus()}
                testID="email"
            />
            <TextField
                ref={password}
                password
                label={t('password')}
                value={form.values.password}
                error={problem(form.errors.password)}
                onChangeText={(text) => form.set('password', text)}
                autoComplete="current-password"
                returnKeyType="go"
                onSubmitEditing={submit}
                testID="password"
            />
            <FormError
                action={
                    action.wrong && (
                        <Button
                            variant="link"
                            onPress={() => router.push('/verify-email')}
                        >
                            {t('emailNotVerified')}
                        </Button>
                    )
                }
            >
                {action.message}
            </FormError>
            <Button
                onPress={submit}
                busy={action.busy}
                disabled={action.limited}
                testID="sign-in"
            >
                {t('signIn')}
            </Button>
            <Button
                variant="link"
                onPress={() => router.push('/forgot-password')}
            >
                {t('forgotPassword')}
            </Button>
            <Button variant="secondary" onPress={() => router.push('/sign-up')}>
                {t('createAccount')}
            </Button>
        </AuthScreen>
    );
}
