'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { MorphButton } from '@/components/ui/morph-button';
import { signIn } from '../api/auth';
import { useAuthAction } from '../hooks/use-auth-action';
import { useEnter } from '../hooks/use-enter';
import { useFarewell } from '../hooks/use-sign-out';
import { useToast } from '../hooks/use-toast';
import { loginSchema } from '../schemas/identity';
import { AuthScreen } from './auth-shell';
import { FormError } from '@/components/form-error';
import { takePlace } from '@/lib/auth/return-to';
import { IdentityForm, PasswordField, TextField } from './form-fields';
import { SocialSignIn } from './social-sign-in';

export function LoginForm({
    providers,
    problem,
}: {
    providers: string[];
    /** Why a provider sent the user back here. */
    problem?: 'oauth' | 'limited' | 'unavailable' | 'closed';
}) {
    const t = useTranslations('identity');
    const toast = useToast();
    const enter = useEnter();
    useFarewell();
    const form = useForm({
        resolver: zodResolver(loginSchema),
        defaultValues: { email: '', password: '' },
    });
    const action = useAuthAction(signIn, {
        refused: t('wrongCredentials'),
        onSuccess: ({ twoFactorRequired, twoFactorSetupRequired }) => {
            if (twoFactorSetupRequired) return enter('/auth/2fa/setup');
            if (!twoFactorRequired) toast.success('signedIn');
            enter(twoFactorRequired ? '/auth/2fa' : (takePlace() ?? '/home'));
        },
    });
    return (
        <AuthScreen title={t('signIn')} description={t('signInHint')}>
            {problem && !action.message && (
                <FormError>{t(`signInProblem.${problem}`)}</FormError>
            )}
            <SocialSignIn providers={providers} />
            <IdentityForm form={form} onSubmit={action.run}>
                <TextField
                    name="email"
                    type="email"
                    label={t('email')}
                    placeholder={t('emailExample')}
                    autoComplete="email"
                />
                <PasswordField
                    name="password"
                    label={t('password')}
                    placeholder="••••••••"
                    aside={
                        <Link
                            href="/auth/forgot-password"
                            className="text-brand-text text-sm font-bold underline-offset-4 hover:underline"
                        >
                            {t('forgotPassword')}
                        </Link>
                    }
                />
                {action.message && (
                    <FormError>
                        {action.message}{' '}
                        {action.message === t('wrongCredentials') && (
                            <Link
                                href="/auth/verify-email"
                                className="text-destructive underline underline-offset-4"
                            >
                                {t('emailNotVerified')}
                            </Link>
                        )}
                    </FormError>
                )}
                <MorphButton
                    type="submit"
                    size="lg"
                    className="mt-1 w-full"
                    phase={action.phase}
                    disabled={action.limited}
                    busyLabel={t('signingIn')}
                >
                    {t('signIn')}
                </MorphButton>
            </IdentityForm>
            <p className="text-muted-foreground text-center">
                {t('noAccount')}{' '}
                <Button variant="link" className="h-auto px-1" asChild>
                    <Link href="/auth/register">{t('signUp')}</Link>
                </Button>
            </p>
        </AuthScreen>
    );
}
