'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { FormError } from '@/components/form-error';
import { ListState } from '@/components/list-state';
import {
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { MorphButton } from '@/components/ui/morph-button';
import type { ErasurePreview, Member } from '../api/admin';
import { useErasurePreview, useOrderErasure } from '../hooks/use-admin';
import { useAuthAction } from '../hooks/use-auth-action';
import { securityActionSchema } from '../schemas/identity';
import { CodeField, IdentityForm, TextField } from './form-fields';

const schema = securityActionSchema(true);

/** What would be deleted, and the form that orders it. Lives inside an open dialog only. */
export function EraseDialog({
    user,
    onDone,
}: {
    user: Member;
    onDone: () => void;
}) {
    const t = useTranslations('identity');
    const preview = useErasurePreview(user.id);
    const form = useForm({
        resolver: zodResolver(schema),
        defaultValues: { reason: '', email: '', code: '' },
    });
    const request = useAuthAction(useOrderErasure(user.id), {
        onSuccess: onDone,
        // A code works once, so the next try needs another one.
        onError: () => form.resetField('code'),
    });
    return (
        <>
            <DialogHeader>
                <DialogTitle>
                    {t('erasure.order')} · {user.displayName}
                </DialogTitle>
                <DialogDescription>{t('erasure.text')}</DialogDescription>
            </DialogHeader>
            <ListState query={preview} rows={1}>
                {(data) => <Preview {...data} />}
            </ListState>
            {preview.data && (
                <IdentityForm form={form} onSubmit={request.run}>
                    <TextField
                        name="email"
                        type="email"
                        label={t('theirEmail')}
                        placeholder={t('emailExample')}
                        autoComplete="off"
                    />
                    <TextField
                        name="reason"
                        label={t('reason')}
                        placeholder={t('erasure.reason')}
                        autoComplete="off"
                        maxLength={200}
                    />
                    <div className="grid gap-2">
                        {/* No onComplete: this one is worth a click of its own. */}
                        <CodeField />
                        <p className="text-muted-foreground text-sm">
                            {t('yourCodeHint')}
                        </p>
                    </div>
                    <FormError>{request.message}</FormError>
                    <MorphButton
                        type="submit"
                        className="w-full"
                        variant="destructive"
                        phase={request.phase}
                        disabled={request.limited}
                        busyLabel={t('working')}
                    >
                        {t('erasure.order')}
                    </MorphButton>
                </IdentityForm>
            )}
        </>
    );
}

function Preview({ items, orders, paidPlan }: ErasurePreview) {
    const t = useTranslations('identity.erasure');
    const found = items.filter(
        ({ name, amount }) =>
            amount > 0 && t.has(`item.${name}` as 'item.posts'),
    );
    return (
        <div className="bg-muted grid gap-2 rounded-2xl p-4 font-semibold">
            <p>
                {found.length
                    ? t('deletes', {
                          items: found
                              .map(({ name, amount }) =>
                                  t(`item.${name}` as 'item.posts', {
                                      count: amount,
                                  }),
                              )
                              .join(', '),
                      })
                    : t('nothing')}
            </p>
            {orders > 0 && <p>{t('orders', { count: orders })}</p>}
            {paidPlan && <p className="text-destructive">{t('paidPlan')}</p>}
        </div>
    );
}
