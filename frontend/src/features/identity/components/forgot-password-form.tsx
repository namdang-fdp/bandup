'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { KeyRound } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { MailCheckIcon } from '@/components/ui/mail-check';
import { MorphButton } from '@/components/ui/morph-button';
import { requestPasswordReset } from '../api/auth';
import { useAuthAction } from '../hooks/use-auth-action';
import { emailSchema } from '../schemas/identity';
import { AuthScreen } from './auth-shell';
import { FormError } from '@/components/form-error';
import { IdentityForm, TextField } from './form-fields';
import { BackToSignIn } from './verify-email';

export function ForgotPasswordForm() {
    const t = useTranslations('identity');
    const [sentTo, setSentTo] = useState('');
    const form = useForm({
        resolver: zodResolver(emailSchema),
        defaultValues: { email: '' },
    });
    const action = useAuthAction(requestPasswordReset, {
        onSuccess: (_, email) => setSentTo(email),
    });
    if (sentTo)
        return (
            <AuthScreen
                key="sent"
                icon={<MailCheckIcon size={40} />}
                title={t('checkInbox')}
                // The same words whether or not the account exists.
                description={t('resetSent', { email: sentTo })}
            >
                <div className="grid justify-items-center gap-1">
                    <Button
                        variant="link"
                        onClick={() => {
                            action.reset();
                            setSentTo('');
                        }}
                    >
                        {t('sendAgain')}
                    </Button>
                    <BackToSignIn />
                </div>
            </AuthScreen>
        );
    return (
        <AuthScreen
            icon={<KeyRound className="size-10" />}
            title={t('forgotPasswordTitle')}
            description={t('forgotPasswordText')}
        >
            <IdentityForm
                form={form}
                onSubmit={({ email }) => action.run(email)}
            >
                <TextField
                    name="email"
                    type="email"
                    label={t('email')}
                    placeholder={t('emailExample')}
                    autoComplete="email"
                />
                <FormError>{action.message}</FormError>
                <MorphButton
                    type="submit"
                    size="lg"
                    phase={action.phase}
                    disabled={action.limited}
                    busyLabel={t('sending')}
                >
                    {t('sendResetLink')}
                </MorphButton>
            </IdentityForm>
            <BackToSignIn />
        </AuthScreen>
    );
}
