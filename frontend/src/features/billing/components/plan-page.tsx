'use client';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ClaimFreeAi } from '@/components/claim-free-ai';
import { FormError } from '@/components/form-error';
import { ListState } from '@/components/list-state';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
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

const bars = {
    AI_WRITING_GRADING: '*:data-[slot=progress-indicator]:bg-skill-writing',
    AI_SPEAKING_LIVE: '*:data-[slot=progress-indicator]:bg-skill-speaking',
    AI_SPEAKING_TRIAL: '*:data-[slot=progress-indicator]:bg-skill-speaking',
};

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
        <Card className="gap-4 px-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <h2
                    ref={heading}
                    tabIndex={-1}
                    className="text-xl outline-none"
                >
                    {mine.endsAt
                        ? t('until', {
                              plan: text.name(mine),
                              date: text.date(mine.endsAt),
                          })
                        : text.name(mine)}
                </h2>
                {mine.planCode !== 'FREE' && (
                    <Badge className="bg-success-soft text-success">
                        {t('active')}
                    </Badge>
                )}
            </div>
            {unclaimed.length ? (
                <ClaimFreeAi onClaim={() => (claimed.current = true)}>
                    <p>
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
                features.map(({ feature, quota, used }) => {
                    const left = Math.max(0, quota - used);
                    return (
                        <div key={feature} className="grid gap-2">
                            <p className="flex justify-between gap-3">
                                <span>{t(`features.${feature}.name`)}</span>
                                <strong className="tabular-nums">
                                    {t('leftOf', { left, quota })}
                                </strong>
                            </p>
                            <Progress
                                value={quota ? (left / quota) * 100 : 0}
                                aria-label={t(`features.${feature}.name`)}
                                aria-valuetext={t('leftOf', { left, quota })}
                                className={cn('bg-muted', bars[feature])}
                            />
                        </div>
                    );
                })
            )}
            <p className="text-muted-foreground text-sm empty:hidden">
                {[
                    !unclaimed.length &&
                        resetsAt &&
                        t('resets', { date: text.date(resetsAt) }),
                    mine.endsAt && t('noRenewal'),
                ]
                    .filter(Boolean)
                    .join(' ')}
            </p>
        </Card>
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
    return (
        <section aria-labelledby="plans" className="grid gap-3">
            <h2 id="plans" className="text-xl">
                {t('plans.title')}
            </h2>
            <ul className="grid gap-3 md:grid-cols-[repeat(auto-fit,minmax(13rem,1fr))]">
                {plans.map((plan) => {
                    const lower = price !== undefined && plan.priceVnd < price;
                    return (
                        <li key={plan.code} className="grid">
                            <Card className="content-start gap-4 px-5">
                                <div>
                                    <h3 className="text-lg font-bold">
                                        {plan.name}
                                    </h3>
                                    <p className="font-heading text-3xl font-extrabold">
                                        {t('plans.price', {
                                            price: plan.priceVnd,
                                        })}
                                    </p>
                                    <p className="text-muted-foreground text-sm">
                                        {t('plans.month')}
                                    </p>
                                </div>
                                <ul>
                                    {shownFeatures(plan.features).map(
                                        ({ feature, quota }) => (
                                            <li key={feature}>
                                                {t(
                                                    `features.${feature}.count`,
                                                    {
                                                        count: quota,
                                                    },
                                                )}
                                            </li>
                                        ),
                                    )}
                                </ul>
                                {!lifetime && (
                                    <Button
                                        className="mt-auto h-auto min-h-11 self-start justify-self-start whitespace-normal"
                                        variant={
                                            lower ? 'secondary' : 'default'
                                        }
                                        disabled={lower}
                                        onClick={() => onChoose(plan)}
                                    >
                                        {t(
                                            lower
                                                ? 'plans.lower'
                                                : plan.code === mine.planCode
                                                  ? 'plans.renew'
                                                  : mine.planCode === 'FREE'
                                                    ? 'plans.buy'
                                                    : 'plans.upgrade',
                                        )}
                                    </Button>
                                )}
                            </Card>
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}

function Orders({ orders }: { orders: Order[] }) {
    const t = useTranslations('billing');
    const text = usePlanText();
    return (
        <Card className="gap-3 px-4 md:px-6">
            <h2 className="text-lg">{t('orders.title')}</h2>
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
                            <TableCell className="px-1 whitespace-normal">
                                <Link
                                    href={`/account/plan/orders/${order.id}`}
                                    prefetch={false}
                                    className="focus-visible:ring-ring/50 rounded-sm font-bold underline-offset-4 outline-none hover:underline focus-visible:ring-[3px]"
                                >
                                    {text.date(order.createdAt)} ·{' '}
                                    {order.planName}
                                </Link>
                                <span className="text-muted-foreground block break-all tabular-nums">
                                    {order.orderCode}
                                </span>
                            </TableCell>
                            <TableCell className="px-1 tabular-nums">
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
        </Card>
    );
}
