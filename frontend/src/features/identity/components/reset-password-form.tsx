'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { CircleCheckBig, LockKeyhole, Unlink } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { MorphButton } from '@/components/ui/morph-button';
import { ApiError } from '@/lib/api/errors';
import { resetPassword } from '../api/auth';
import { consumeResetToken } from '../utils/reset-token';
import { useAuthAction } from '../hooks/use-auth-action';
import { newPasswordSchema } from '../schemas/identity';
import { AuthScreen } from './auth-shell';
import { FormError } from '@/components/form-error';
import { IdentityForm, PasswordField } from './form-fields';

export function ResetPasswordForm() {
    const t = useTranslations('identity');
    // Memory only. The fragment is gone from the address bar before any request.
    const token = useRef<string>(undefined);
    const [step, setStep] = useState<'edit' | 'invalid' | 'saved'>('edit');
    useEffect(() => {
        token.current ??= consumeResetToken();
        if (!token.current) queueMicrotask(() => setStep('invalid'));
    }, []);
    const form = useForm({
        resolver: zodResolver(newPasswordSchema),
        defaultValues: { newPassword: '', confirm: '' },
    });
    const action = useAuthAction(
        (newPassword: string) =>
            resetPassword({ token: token.current ?? '', newPassword }),
        {
            onSuccess: () => {
                token.current = '';
                setStep('saved');
            },
            onError: (error) => {
                const used =
                    error instanceof ApiError && error.code === 'INVALID_TOKEN';
                if (used) setStep('invalid');
                return used;
            },
        },
    );
    if (step === 'saved')
        return (
            <AuthScreen
                key={step}
                icon={<CircleCheckBig className="size-10" />}
                title={t('passwordSaved')}
                description={t('passwordSavedText')}
            >
                <Button size="lg" asChild>
                    <Link href="/auth/login">{t('signIn')}</Link>
                </Button>
            </AuthScreen>
        );
    if (step === 'invalid')
        return (
            <AuthScreen
                key={step}
                icon={<Unlink className="size-10" />}
                title={t('resetLinkInvalid')}
                description={t('resetLinkInvalidText')}
            >
                <Button size="lg" asChild>
                    <Link href="/auth/forgot-password">
                        {t('requestAnotherLink')}
                    </Link>
                </Button>
            </AuthScreen>
        );
    return (
        <AuthScreen
            icon={<LockKeyhole className="size-10" />}
            title={t('resetPassword')}
            description={t('resetPasswordText')}
        >
            <IdentityForm
                form={form}
                onSubmit={({ newPassword }) => action.run(newPassword)}
            >
                <PasswordField
                    name="newPassword"
                    label={t('newPassword')}
                    placeholder={t('passwordExample')}
                    maxLength={128}
                    checklist
                />
                <PasswordField
                    name="confirm"
                    label={t('confirmPassword')}
                    placeholder={t('confirmPasswordExample')}
                    autoComplete="new-password"
                />
                <FormError>{action.message}</FormError>
                <MorphButton
                    type="submit"
                    size="lg"
                    phase={action.phase}
                    disabled={action.limited}
                    busyLabel={t('saving')}
                >
                    {t('savePassword')}
                </MorphButton>
            </IdentityForm>
        </AuthScreen>
    );
}
