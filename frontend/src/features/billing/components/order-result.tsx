'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { FormError } from '@/components/form-error';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Workspace } from '@/components/workspace';
import { site } from '@/config/site';
import { ApiError } from '@/lib/api/errors';
import { planKey, useMyPlan } from '@/lib/billing/use-my-plan';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import { ordersKey, useOrder, type Order } from '../api/billing';
import { usePlanText } from './use-plan-text';

/** Where payOS sends the buyer back to. */
export function OrderResult({ id }: { id: string }) {
    const t = useTranslations('billing');
    const content = useTranslations('content');
    const message = useErrorMessage();
    const query = useOrder(id);
    const { data: order, error } = query;
    // Spring answers 400 to an address that is not an id at all.
    if (
        !order &&
        error instanceof ApiError &&
        (error.status === 404 || error.status === 400)
    )
        notFound();
    return (
        <Workspace
            title={t('order.title')}
            back={{ href: '/account/plan', text: t('title') }}
        >
            {order ? (
                <State order={order} checkedAt={query.dataUpdatedAt} />
            ) : error ? (
                <div className="grid justify-items-start gap-3">
                    <FormError>{message(error)}</FormError>
                    <Button
                        variant="outline"
                        onClick={() => void query.refetch()}
                    >
                        {content('retry')}
                    </Button>
                </div>
            ) : (
                <Skeleton aria-busy className="h-48 rounded-3xl" />
            )}
        </Workspace>
    );
}

function State({ order, checkedAt }: { order: Order; checkedAt: number }) {
    const t = useTranslations('billing.order');
    const text = usePlanText();
    const queries = useQueryClient();
    const { status } = order;
    useEffect(() => {
        // The plan and the history in the cache are from before the payment.
        if (status !== 'PENDING') {
            void queries.invalidateQueries({ queryKey: planKey });
            void queries.invalidateQueries({ queryKey: ordersKey });
        }
    }, [status, queries]);
    const back = (
        <Button variant={status === 'PAID' ? 'secondary' : 'default'} asChild>
            <Link href="/account/plan">{t('back')}</Link>
        </Button>
    );
    const summary = (
        <p className="text-muted-foreground text-sm wrap-anywhere">
            {t('summary', {
                code: String(order.orderCode),
                plan: order.planName,
                price: order.amountVnd,
            })}
        </p>
    );
    let body: ReactNode;
    let actions: ReactNode = back;
    if (status === 'PENDING') {
        body = <p>{t('pendingText')}</p>;
        actions = order.checkoutUrl &&
            Date.parse(order.expiresAt) > checkedAt && (
                <Button asChild>
                    <a href={order.checkoutUrl}>{t('reopen')}</a>
                </Button>
            );
    } else if (status === 'PAID') {
        body = <Granted planCode={order.planCode} />;
        actions = (
            <>
                <Button asChild>
                    <Link href="/practice">{t('write')}</Link>
                </Button>
                {back}
            </>
        );
    } else if (status === 'REFUNDED') {
        body = order.refundedAt && (
            <p>{t('refundedText', { date: text.date(order.refundedAt) })}</p>
        );
    } else {
        body = (
            <p>
                {t.rich('stillGranted', {
                    email: site.email,
                    mail: (words) => (
                        <a
                            href={`mailto:${site.email}`}
                            className="text-brand-text font-bold wrap-anywhere underline"
                        >
                            {words}
                        </a>
                    ),
                })}
            </p>
        );
    }
    return (
        <Card className="items-center gap-4 px-6 text-center">
            {/* Read out when the answer arrives. */}
            <div role="status" className="grid gap-3">
                <h2 className="text-2xl">{t(status)}</h2>
                {body}
            </div>
            {summary}
            <div className="flex flex-wrap justify-center gap-3 empty:hidden">
                {actions}
            </div>
        </Card>
    );
}

/** The plan as it is now, which the payment just changed. */
function Granted({ planCode }: { planCode: string }) {
    const t = useTranslations('billing.order');
    const text = usePlanText();
    const { data, isFetching } = useMyPlan();
    if (!data || isFetching)
        return <Skeleton aria-busy className="h-6 w-64 justify-self-center" />;
    // An older order, opened from the history: today's plan says nothing about it.
    if (data.planCode !== planCode) return null;
    const values = {
        plan: text.name(data),
        uses: text.uses(data.features, ({ quota, used }) =>
            Math.max(0, quota - used),
        ),
    };
    return (
        <p>
            {data.endsAt
                ? t('paidText', { ...values, date: text.date(data.endsAt) })
                : t('paidForever', values)}
        </p>
    );
}
