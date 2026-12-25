'use client';

import { useLocale, useTranslations } from 'next-intl';
import { FormError } from '@/components/form-error';
import { ListState } from '@/components/list-state';
import {
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { MorphButton } from '@/components/ui/morph-button';
import {
    useRecordRefund,
    useRefundCheck,
    type AdminOrder,
} from '@/lib/billing/admin';
import { useErrorMessage } from '@/lib/hooks/use-error-message';

/** Records a transfer the administrator already made. Lives inside an open dialog only. */
export function RefundDialog({
    order,
    buyer,
    onDone,
}: {
    order: AdminOrder;
    buyer: string;
    onDone: () => void;
}) {
    const t = useTranslations('adminBilling');
    const locale = useLocale();
    const message = useErrorMessage();
    const check = useRefundCheck(order.id);
    const record = useRecordRefund();
    return (
        <>
            <DialogHeader>
                <DialogTitle>
                    {t('refundTitle', { code: String(order.orderCode) })}
                </DialogTitle>
                <DialogDescription>
                    {buyer} · {order.planName} ·{' '}
                    {order.amountVnd.toLocaleString(locale, {
                        style: 'currency',
                        currency: 'VND',
                    })}
                </DialogDescription>
            </DialogHeader>
            <p className="bg-warning-soft rounded-2xl px-4 py-3">
                <strong>{t('sendsNoMoney')}</strong> {t('transferFirst')}
            </p>
            <ListState query={check} rows={1}>
                {({ daysSincePaid, usesSincePaid, withinPolicy }) => (
                    <div className="grid gap-1">
                        <p className="font-semibold">
                            {t('sincePaid', {
                                days: daysSincePaid,
                                uses: usesSincePaid,
                            })}
                        </p>
                        <p className="text-muted-foreground">
                            {t(withinPolicy ? 'withinPolicy' : 'outsidePolicy')}
                        </p>
                    </div>
                )}
            </ListState>
            <p className="text-muted-foreground">{t('refundEffect')}</p>
            <FormError>{record.error && message(record.error)}</FormError>
            <MorphButton
                phase={record.isPending ? 'busy' : 'idle'}
                busyLabel={t('saving')}
                disabled={!check.data}
                onClick={() => record.mutate(order.id, { onSuccess: onDone })}
            >
                {t('recordRefund')}
            </MorphButton>
        </>
    );
}
