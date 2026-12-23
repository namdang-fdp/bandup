'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import type { z } from 'zod';
import {
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { MorphButton } from '@/components/ui/morph-button';
import type { Member, SecurityAction } from '../api/admin';
import { useSecurityAction } from '../hooks/use-admin';
import { useAuthAction } from '../hooks/use-auth-action';
import { securityActionSchema } from '../schemas/identity';
import { FormError } from '@/components/form-error';
import { CodeField, IdentityForm, TextField } from './form-fields';

/** One confirmed action on somebody else's account. Lives inside an open dialog only. */
export function AdminSecurityDialog({
    user,
    action,
    onDone,
}: {
    user: Member;
    action: SecurityAction;
    onDone: () => void;
}) {
    const t = useTranslations('identity');
    const resets = action === 'RESET_TWO_FACTOR';
    const schema = securityActionSchema(resets);
    const form = useForm({
        resolver: zodResolver(schema),
        defaultValues: {
            reason: '',
            email: '',
            code: '',
        },
    });
    const send = useSecurityAction(user.id);
    const request = useAuthAction(send, {
        onSuccess: onDone,
        // A code works once, so the next try needs another one.
        onError: () => form.resetField('code'),
    });
    const submit = ({ email, ...values }: z.infer<typeof schema>) =>
        request.run({ ...values, action, email: resets ? email : undefined });
    return (
        <>
            <DialogHeader>
                <DialogTitle>
                    {t(`securityActions.${action}.title`)} · {user.displayName}
                </DialogTitle>
                <DialogDescription>
                    {t(`securityActions.${action}.text`)}
                </DialogDescription>
            </DialogHeader>
            <IdentityForm form={form} onSubmit={submit}>
                {resets && (
                    <TextField
                        name="email"
                        type="email"
                        label={t('theirEmail')}
                        placeholder={t('emailExample')}
                        autoComplete="off"
                    />
                )}
                <TextField
                    name="reason"
                    label={t('reason')}
                    placeholder={t(`securityActions.${action}.reason`)}
                    autoComplete="off"
                    maxLength={200}
                />
                <div className="grid gap-2">
                    <CodeField onComplete={() => form.handleSubmit(submit)()} />
                    <p className="text-muted-foreground text-sm">
                        {t('yourCodeHint')}
                    </p>
                </div>
                <FormError>{request.message}</FormError>
                <MorphButton
                    type="submit"
                    className="w-full"
                    variant={action === 'UNLOCK' ? 'default' : 'destructive'}
                    phase={request.phase}
                    disabled={request.limited}
                    busyLabel={t('working')}
                >
                    {t(`securityActions.${action}.title`)}
                </MorphButton>
            </IdentityForm>
        </>
    );
}
