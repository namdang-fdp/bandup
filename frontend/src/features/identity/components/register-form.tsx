'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { MorphButton } from '@/components/ui/morph-button';
import { signUp } from '../api/auth';
import { useAuthAction } from '../hooks/use-auth-action';
import { registerSchema } from '../schemas/identity';
import { AuthScreen } from './auth-shell';
import { CheckInbox } from './check-inbox';
import { FormError } from '@/components/form-error';
import { IdentityForm, PasswordField, TextField } from './form-fields';
import { SocialSignIn } from './social-sign-in';

export function RegisterForm({ providers }: { providers: string[] }) {
    const t = useTranslations('identity');
    // The address stays in memory: never in the URL or storage.
    const [sentTo, setSentTo] = useState('');
    const form = useForm({
        resolver: zodResolver(registerSchema),
        defaultValues: { name: '', email: '', password: '' },
    });
    const action = useAuthAction(signUp, {
        onSuccess: (_, { email }) => setSentTo(email),
    });
    if (sentTo)
        return (
            <CheckInbox
                email={sentTo}
                onEdit={() => {
                    action.reset();
                    setSentTo('');
                }}
            />
        );
    return (
        <AuthScreen title={t('createAccount')} description={t('signUpHint')}>
            <SocialSignIn providers={providers} />
            <IdentityForm form={form} onSubmit={action.run}>
                <TextField
                    name="name"
                    label={t('displayName')}
                    placeholder={t('nameExample')}
                    autoComplete="name"
                    maxLength={128}
                />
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
                    placeholder={t('passwordExample')}
                    maxLength={128}
                    checklist
                />
                <FormError>{action.message}</FormError>
                <MorphButton
                    type="submit"
                    size="lg"
                    className="mt-1 w-full"
                    phase={action.phase}
                    disabled={action.limited}
                    busyLabel={t('creatingAccount')}
                >
                    {t('createAccount')}
                </MorphButton>
            </IdentityForm>
            <p className="text-muted-foreground text-center">
                {t('haveAccount')}{' '}
                <Button variant="link" className="h-auto px-1" asChild>
                    <Link href="/auth/login">{t('signIn')}</Link>
                </Button>
            </p>
        </AuthScreen>
    );
}
