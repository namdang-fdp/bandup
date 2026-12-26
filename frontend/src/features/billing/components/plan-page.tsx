'use client';

import { Check } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { PlanMeters } from '@/components/plan-meters';
import { ClaimFreeAi } from '@/components/claim-free-ai';
import { FormError } from '@/components/form-error';
import { ListState } from '@/components/list-state';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { Workspace } from '@/components/workspace';
import { shownFeatures } from '@/lib/billing/features';
import { useMyPlan, usePlans } from '@/lib/billing/use-my-plan';
import type { components } from '@/lib/api/schema';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import { cn } from '@/lib/utils';
import { useOrders, type Order, type Plan } from '../api/billing';
import { BuyDialog } from './buy-dialog';
import { statusLooks } from './status-looks';
import { usePlanText } from './use-plan-text';

type MyPlan = components['schemas']['MyPlanResponse'];

export function PlanPage() {
    const t = useTranslations('billing');
    const plan = useMyPlan();
    const plans = usePlans();
    const orders = useOrders();
    const message = useErrorMessage();
    const [chosen, setChosen] = useState<Plan>();
    return (
        <Workspace title={t('title')}>
            <ListState query={plan}>
                {(mine) => (
                    <>
                        <Current mine={mine} />
                        {!!plans.data?.length && (
                            <Plans
                                mine={mine}
                                plans={plans.data}
                                onChoose={setChosen}
                            />
                        )}
                        {chosen && (
                            <BuyDialog
                                key={chosen.code}
                                plan={chosen}
                                mine={mine}
                                onClose={() => setChosen(undefined)}
                            />
                        )}
                    </>
                )}
            </ListState>
            {!!orders.data?.length && <Orders orders={orders.data} />}
            {!!orders.error && <FormError>{message(orders.error)}</FormError>}
        </Workspace>
    );
}

function Current({ mine }: { mine: MyPlan }) {
    const t = useTranslations('billing');
    const text = usePlanText();
    const features = shownFeatures(mine.features);
    const unclaimed = features.filter(
        ({ status }) => status === 'CLAIM_REQUIRED',
    );
    const resetsAt = features.find((feature) => feature.resetsAt)?.resetsAt;
    // The claim button goes away once it worked, and the focus must not go with it.
    const claimed = useRef(false);
    const heading = useRef<HTMLHeadingElement>(null);
    useEffect(() => {
        if (unclaimed.length || !claimed.current) return;
        claimed.current = false;
        heading.current?.focus();
    }, [unclaimed.length]);
    return (
        <section className="bg-brand grid gap-x-12 gap-y-8 rounded-4xl p-6 md:p-8 lg:grid-cols-[2fr_3fr] lg:items-center">
            <div className="grid gap-2">
                <h2
                    ref={heading}
                    tabIndex={-1}
                    className="text-4xl outline-none md:text-5xl"
                >
                    {text.name(mine)}
                </h2>
                {mine.planCode !== 'FREE' && (
                    <p className="text-lg font-bold">
                        {mine.endsAt
                            ? t('until', { date: text.date(mine.endsAt) })
                            : t('forever')}
                    </p>
                )}
                <p className="text-sm empty:hidden">
                    {[
                        !unclaimed.length &&
                            resetsAt &&
                            // Uses that would come back when the plan ends do not.
                            (!mine.endsAt || resetsAt < mine.endsAt) &&
                            t('resets', { date: text.date(resetsAt) }),
                        mine.endsAt && t('noRenewal'),
                    ]
                        .filter(Boolean)
                        .join(' ')}
                </p>
            </div>
            {unclaimed.length ? (
                <ClaimFreeAi onClaim={() => (claimed.current = true)}>
                    <p className="text-lg">
                        {t('claim.text', {
                            uses: text.uses(
                                unclaimed,
                                ({ quota }) => quota,
                                'claim',
                            ),
                        })}
                    </p>
                </ClaimFreeAi>
            ) : (
                <PlanMeters features={mine.features} large />
            )}
        </section>
    );
}

function Plans({
    mine,
    plans,
    onChoose,
}: {
    mine: MyPlan;
    plans: Plan[];
    onChoose: (plan: Plan) => void;
}) {
    const t = useTranslations('billing');
    const lifetime = mine.planCode !== 'FREE' && !mine.endsAt;
    // Spring compares prices too. A plan that is not sold has none here, and Spring then refuses.
    const price = plans.find(({ code }) => code === mine.planCode)?.priceVnd;
    // One button stands out: the next step up.
    const next = plans.find(({ priceVnd }) => priceVnd > (price ?? 0));
    return (
        <section aria-labelledby="plans" className="mt-4 grid gap-4">
            <h2 id="plans" className="text-2xl">
                {t('plans.title')}
            </h2>
            <Card className="@container overflow-hidden py-0">
                <ul className="grid divide-y @2xl:auto-cols-fr @2xl:grid-flow-col @2xl:divide-x @2xl:divide-y-0">
                    {plans.map((plan) => {
                        const lower =
                            price !== undefined && plan.priceVnd < price;
                        const current = plan.code === mine.planCode;
                        return (
                            <li
                                key={plan.code}
                                className={cn(
                                    'grid content-start gap-5 p-6',
                                    current && 'bg-brand-soft',
                                )}
                            >
                                <div className="grid gap-1">
                                    <div className="flex min-h-7 flex-wrap items-center gap-2">
                                        <h3 className="text-xl font-bold">
                                            {plan.name}
                                        </h3>
                                        {current && (
                                            <Badge>{t('plans.current')}</Badge>
                                        )}
                                    </div>
                                    <p className="flex flex-wrap items-baseline gap-x-1.5">
                                        <span className="font-heading text-3xl font-extrabold">
                                            {t('plans.price', {
                                                price: plan.priceVnd,
                                            })}
                                        </span>{' '}
                                        <span className="text-muted-foreground text-sm">
                                            {t('plans.month')}
                                        </span>
                                    </p>
                                </div>
                                {!lifetime && (
                                    <Button
                                        className="h-auto min-h-11 w-full whitespace-normal"
                                        variant={
                                            plan === next
                                                ? 'default'
                                                : 'outline'
                                        }
                                        disabled={lower}
                                        onClick={() => onChoose(plan)}
                                    >
                                        {t(
                                            lower
                                                ? 'plans.lower'
                                                : current
                                                  ? 'plans.renew'
                                                  : mine.planCode === 'FREE'
                                                    ? 'plans.buy'
                                                    : 'plans.upgrade',
                                        )}
                                    </Button>
                                )}
                                <ul className="grid gap-2">
                                    {shownFeatures(plan.features).map(
                                        ({ feature, quota }) => (
                                            <li
                                                key={feature}
                                                className="flex items-center gap-2"
                                            >
                                                <Check
                                                    aria-hidden
                                                    className="text-brand-text size-4 shrink-0"
                                                />
                                                {t(
                                                    `features.${feature}.count`,
                                                    { count: quota },
                                                )}
                                            </li>
                                        ),
                                    )}
                                </ul>
                            </li>
                        );
                    })}
                </ul>
            </Card>
            <p className="text-muted-foreground text-sm">
                {t('buy.once')}{' '}
                <Link
                    href="/purchase-policy"
                    prefetch={false}
                    className="text-brand-text font-bold underline underline-offset-4"
                >
                    {t('buy.policy')}
                </Link>
            </p>
        </section>
    );
}

function Orders({ orders }: { orders: Order[] }) {
    const t = useTranslations('billing');
    const text = usePlanText();
    return (
        <section className="mt-4 grid gap-2">
            <h2 className="text-2xl">{t('orders.title')}</h2>
            <Table>
                <TableHeader className="sr-only">
                    <TableRow>
                        <TableHead>{t('orders.order')}</TableHead>
                        <TableHead>{t('orders.amount')}</TableHead>
                        <TableHead>{t('orders.status')}</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {orders.map((order) => (
                        <TableRow key={order.id}>
                            <TableCell className="w-full px-1 py-3 whitespace-normal">
                                <Link
                                    href={`/account/plan/orders/${order.id}`}
                                    prefetch={false}
                                    className="focus-visible:ring-ring/50 rounded-sm font-bold underline-offset-4 outline-none hover:underline focus-visible:ring-[3px]"
                                >
                                    {order.planName}
                                </Link>
                                <span className="text-muted-foreground flex flex-wrap gap-x-3 tabular-nums">
                                    <span>{text.date(order.createdAt)}</span>
                                    <span>{order.orderCode}</span>
                                </span>
                            </TableCell>
                            <TableCell className="px-3 text-right font-bold tabular-nums">
                                {t('plans.price', { price: order.amountVnd })}
                            </TableCell>
                            <TableCell className="px-1 text-right whitespace-normal">
                                <Badge className={statusLooks[order.status]}>
                                    {t(`status.${order.status}`)}
                                </Badge>
                                {order.refundedAt && (
                                    <span className="text-muted-foreground block text-xs">
                                        {t('orders.refunded', {
                                            date: text.date(order.refundedAt),
                                        })}
                                    </span>
                                )}
                            </TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </section>
    );
}
