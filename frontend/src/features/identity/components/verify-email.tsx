'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { MailWarning } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { MailCheckIcon } from '@/components/ui/mail-check';
import { MorphButton } from '@/components/ui/morph-button';
import { resendVerification } from '../api/auth';
import { useAuthAction } from '../hooks/use-auth-action';
import { emailSchema } from '../schemas/identity';
import { AuthScreen } from './auth-shell';
import { CheckInbox } from './check-inbox';
import { FormError } from '@/components/form-error';
import { IdentityForm, TextField } from './form-fields';

const results = {
    verified: 'verified',
    changed: 'changed',
    'change-pending': 'changePending',
    'provider-pending': 'providerPending',
    invalid: 'invalid',
} as const;
type Result = (typeof results)[keyof typeof results];

/** Where the links in our emails land. `result` only picks a text, it proves nothing. */
export function VerifyEmail({ result = '' }: { result?: string }) {
    const t = useTranslations('identity');
    const kind =
        (results as Partial<Record<string, Result>>)[result] ?? 'request';
    const asksForEmail = kind === 'request' || kind === 'invalid';
    const [sentTo, setSentTo] = useState('');
    const form = useForm({
        resolver: zodResolver(emailSchema),
        defaultValues: { email: '' },
    });
    const action = useAuthAction(resendVerification, {
        onSuccess: (_, email) => setSentTo(email),
    });
    if (sentTo)
        return <CheckInbox email={sentTo} onEdit={() => setSentTo('')} />;
    return (
        <AuthScreen
            icon={
                kind === 'invalid' ? (
                    <MailWarning className="size-10" />
                ) : (
                    <MailCheckIcon size={40} />
                )
            }
            title={t(`emailResult.${kind}.title`)}
            description={t(`emailResult.${kind}.text`)}
        >
            {(kind === 'verified' || kind === 'changed') && (
                <Button size="lg" asChild>
                    <Link href="/auth/login">{t('signIn')}</Link>
                </Button>
            )}
            {asksForEmail && (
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
                        {t('sendVerification')}
                    </MorphButton>
                </IdentityForm>
            )}
            {kind === 'changePending' && (
                <Button variant="link" asChild>
                    <Link href="/account/security">{t('backToAccount')}</Link>
                </Button>
            )}
            {(asksForEmail || kind === 'providerPending') && <BackToSignIn />}
        </AuthScreen>
    );
}

export function BackToSignIn() {
    const t = useTranslations('identity');
    return (
        <Button variant="link" className="justify-self-center" asChild>
            <Link href="/auth/login">{t('backToSignIn')}</Link>
        </Button>
    );
}
