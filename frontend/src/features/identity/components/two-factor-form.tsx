'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { MorphButton } from '@/components/ui/morph-button';
import { ShieldCheckIcon } from '@/components/ui/shield-check';
import { verifyTwoFactor } from '../api/auth';
import { useAuthAction } from '../hooks/use-auth-action';
import { useEnter } from '../hooks/use-enter';
import { useToast } from '../hooks/use-toast';
import { codeSchema } from '../schemas/identity';
import { takePlace } from '@/lib/auth/return-to';
import { AuthScreen } from './auth-shell';
import { FormError } from '@/components/form-error';
import { CodeField, IdentityForm } from './form-fields';
import { BackToSignIn } from './verify-email';

export function TwoFactorForm() {
    const t = useTranslations('identity');
    const toast = useToast();
    const enter = useEnter();
    const form = useForm({
        resolver: zodResolver(codeSchema),
        defaultValues: { code: '' },
    });
    const action = useAuthAction(verifyTwoFactor, {
        refused: t('wrongCode'),
        onSuccess: () => {
            toast.success('signedIn');
            enter(takePlace() ?? '/home');
        },
        onError: () => form.resetField('code'),
    });
    const submit = ({ code }: { code: string }) => action.run(code);
    return (
        <AuthScreen
            icon={<ShieldCheckIcon size={40} />}
            title={t('twoFactor')}
            description={t('twoFactorText')}
        >
            <IdentityForm form={form} onSubmit={submit}>
                <CodeField
                    autoFocus
                    onComplete={() => form.handleSubmit(submit)()}
                />
                <FormError>{action.message}</FormError>
                <MorphButton
                    type="submit"
                    size="lg"
                    phase={action.phase}
                    disabled={action.limited}
                    busyLabel={t('checking')}
                >
                    {t('verify')}
                </MorphButton>
            </IdentityForm>
            <BackToSignIn />
        </AuthScreen>
    );
}
