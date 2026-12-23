'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import {
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    FormControl,
    FormField,
    FormItem,
    FormLabel,
} from '@/components/ui/form';
import { MorphButton } from '@/components/ui/morph-button';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import type { Member, SecurityAction, SecurityReason } from '../api/admin';
import { useSecurityAction } from '../hooks/use-admin';
import { useAuthAction } from '../hooks/use-auth-action';
import { securityActionSchema } from '../schemas/identity';
import { CodeField, FormError, IdentityForm, TextField } from './form-fields';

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
    const reasons: Partial<Record<SecurityReason, string>> = {
        SECURITY: t('reasons.SECURITY'),
        POLICY: t('reasons.POLICY'),
        OWNER_REQUEST: t('reasons.OWNER_REQUEST'),
    };
    const form = useForm({
        resolver: zodResolver(securityActionSchema(resets)),
        defaultValues: {
            reason: (resets
                ? 'LOST_FACTOR'
                : action === 'UNLOCK'
                  ? 'OWNER_REQUEST'
                  : 'SECURITY') as SecurityReason,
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
            <IdentityForm
                form={form}
                onSubmit={({ email, ...values }) =>
                    request.run({
                        ...values,
                        action,
                        email: resets ? email : undefined,
                    })
                }
            >
                {resets ? (
                    <TextField
                        name="email"
                        type="email"
                        label={t('theirEmail')}
                        placeholder={t('emailExample')}
                        autoComplete="off"
                    />
                ) : (
                    <FormField
                        name="reason"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>{t('reason')}</FormLabel>
                                <Select
                                    value={field.value}
                                    onValueChange={field.onChange}
                                >
                                    <FormControl>
                                        <SelectTrigger className="w-full">
                                            <SelectValue />
                                        </SelectTrigger>
                                    </FormControl>
                                    <SelectContent>
                                        {Object.entries(reasons).map(
                                            ([code, label]) => (
                                                <SelectItem
                                                    key={code}
                                                    value={code}
                                                >
                                                    {label}
                                                </SelectItem>
                                            ),
                                        )}
                                    </SelectContent>
                                </Select>
                            </FormItem>
                        )}
                    />
                )}
                <div className="grid gap-2">
                    <CodeField />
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
