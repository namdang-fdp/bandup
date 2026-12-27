'use client';

import { Search } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
import { known, Pager, useListFilters } from '@/components/list-filters';
import { ListState } from '@/components/list-state';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { gooeyToast } from '@/components/ui/goey-toaster';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { Workspace } from '@/components/workspace';
import { useAccount } from '@/lib/auth/use-account';
import {
    useAdminOrders,
    useBuyers,
    useRecheck,
    type AdminOrder,
    type OrderStatus,
} from '@/lib/billing/admin';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import { RefundDialog } from './refund-dialog';
import { statusLooks } from './status-looks';

const pageSize = 20;
const statuses: OrderStatus[] = [
    'PENDING',
    'PAID',
    'REFUNDED',
    'CANCELLED',
    'EXPIRED',
    'FAILED',
];

export function AdminOrders() {
    const t = useTranslations('adminBilling');
    const billing = useTranslations('billing');
    const { session } = useAccount();
    const filters = useListFilters();
    const status = known(filters.params.get('status'), statuses);
    // The shared search keeps its text under one name. Here it is an order number.
    const digits = filters.title.replace(/\D/g, '').slice(0, 16);
    const list = useAdminOrders({
        status,
        orderCode: digits ? Number(digits) : undefined,
        page: filters.page,
        size: pageSize,
    });
    const buyers = useBuyers(
        [...new Set(list.data?.data.map(({ userId }) => userId))].sort(),
        session.permissions.includes('user:manage'),
    );
    const [refunding, refund] = useState<AdminOrder | null>(null);
    // There is no DialogTrigger, so Radix does not know where the focus goes back to.
    const opener = useRef<HTMLElement>(null);
    const name = (order: AdminOrder) =>
        buyers.data?.get(order.userId) ??
        (buyers.isPending ? '…' : t('unknownBuyer'));

    return (
        <Workspace title={t('orders')}>
            <div className="flex flex-wrap items-center gap-3">
                <Select
                    value={status ?? 'ALL'}
                    onValueChange={(next) =>
                        filters.filter({
                            status: next === 'ALL' ? undefined : next,
                        })
                    }
                >
                    <SelectTrigger
                        aria-label={t('status')}
                        className="bg-card w-48"
                    >
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="ALL">{t('allStatuses')}</SelectItem>
                        {statuses.map((code) => (
                            <SelectItem key={code} value={code}>
                                {billing(`status.${code}`)}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
                <div
                    role="search"
                    className="bg-card focus-within:ring-ring/50 flex h-11 min-w-64 flex-1 items-center rounded-full pl-4 shadow-sm focus-within:ring-[3px] md:max-w-xs"
                >
                    <Search
                        aria-hidden
                        className="text-muted-foreground size-5 shrink-0"
                    />
                    <Input
                        type="search"
                        inputMode="numeric"
                        value={filters.typed}
                        maxLength={20}
                        aria-label={t('orderCode')}
                        placeholder={t('orderCode')}
                        className="h-full min-w-0 flex-1 border-0 bg-transparent px-3 focus-visible:ring-0"
                        onChange={({ target }) => filters.search(target.value)}
                    />
                </div>
            </div>
            <ListState query={list}>
                {({ data: orders, meta }) =>
                    orders.length ? (
                        <>
                            <Card aria-busy={list.isPlaceholderData}>
                                <CardContent>
                                    <Orders
                                        orders={orders}
                                        name={name}
                                        onRefund={(order) => {
                                            opener.current =
                                                document.activeElement as HTMLElement;
                                            refund(order);
                                        }}
                                    />
                                </CardContent>
                            </Card>
                            <Pager
                                filters={filters}
                                total={meta.total}
                                size={pageSize}
                            />
                        </>
                    ) : (
                        <Card className="items-center gap-4 px-6 py-12 text-center">
                            <p className="text-lg font-bold">
                                {t(
                                    status || filters.title || filters.page
                                        ? 'noMatch'
                                        : 'noOrders',
                                )}
                            </p>
                        </Card>
                    )
                }
            </ListState>
            <Dialog
                open={!!refunding}
                onOpenChange={(open) => !open && refund(null)}
            >
                <DialogContent
                    closeLabel={t('close')}
                    onCloseAutoFocus={(event) => {
                        event.preventDefault();
                        opener.current?.focus();
                    }}
                >
                    {refunding && (
                        <RefundDialog
                            order={refunding}
                            buyer={name(refunding)}
                            onDone={() => {
                                gooeyToast.success(
                                    t('refundedTitle'),
                                    t('refundedText', {
                                        code: String(refunding.orderCode),
                                    }),
                                );
                                refund(null);
                            }}
                        />
                    )}
                </DialogContent>
            </Dialog>
        </Workspace>
    );
}

function Orders({
    orders,
    name,
    onRefund,
}: {
    orders: AdminOrder[];
    name: (order: AdminOrder) => string;
    onRefund: (order: AdminOrder) => void;
}) {
    const t = useTranslations('adminBilling');
    const billing = useTranslations('billing');
    const message = useErrorMessage();
    const recheck = useRecheck();
    const locale = useLocale();
    const time = (value: string) => (
        <time dateTime={value}>
            {new Date(value).toLocaleString(locale, {
                dateStyle: 'short',
                timeStyle: 'short',
            })}
        </time>
    );
    return (
        <Table className="text-[0.9375rem]">
            <TableHeader>
                <TableRow>
                    <TableHead>{t('buyer')}</TableHead>
                    <TableHead>{t('plan')}</TableHead>
                    <TableHead>{t('amount')}</TableHead>
                    <TableHead>{t('status')}</TableHead>
                    <TableHead>{t('created')}</TableHead>
                    <TableHead>
                        <span className="sr-only">{t('actions')}</span>
                    </TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {orders.map((order) => (
                    <TableRow key={order.id}>
                        <TableCell>
                            <span className="block font-bold">
                                {name(order)}
                            </span>
                            <span className="text-muted-foreground tabular-nums">
                                {order.orderCode}
                            </span>
                        </TableCell>
                        <TableCell>{order.planName}</TableCell>
                        <TableCell className="tabular-nums">
                            {billing('plans.price', { price: order.amountVnd })}
                        </TableCell>
                        <TableCell>
                            <Badge className={statusLooks[order.status]}>
                                {billing(`status.${order.status}`)}
                            </Badge>
                            {order.problem && (
                                <span className="text-destructive mt-1 block text-sm font-bold">
                                    {t(`problem.${order.problem}`)}
                                </span>
                            )}
                            {order.refundedAt && (
                                <span className="text-muted-foreground mt-1 block text-sm">
                                    {time(order.refundedAt)}
                                </span>
                            )}
                        </TableCell>
                        <TableCell>{time(order.createdAt)}</TableCell>
                        <TableCell>
                            {order.status === 'PAID' && (
                                <Button
                                    variant="outline"
                                    size="sm"
                                    aria-label={`${t('refund')}: ${order.orderCode}`}
                                    onClick={() => onRefund(order)}
                                >
                                    {t('refund')}
                                </Button>
                            )}
                            {(order.problem ||
                                !['PAID', 'REFUNDED'].includes(
                                    order.status,
                                )) && (
                                <Button
                                    variant="outline"
                                    size="sm"
                                    disabled={recheck.isPending}
                                    aria-busy={
                                        recheck.isPending &&
                                        recheck.variables === order.id
                                    }
                                    aria-label={`${t('recheck')}: ${order.orderCode}`}
                                    onClick={() =>
                                        recheck.mutate(order.id, {
                                            onSuccess: ({ status }) =>
                                                gooeyToast.success(
                                                    t('recheckedTitle'),
                                                    t('recheckedText', {
                                                        code: String(
                                                            order.orderCode,
                                                        ),
                                                        status: billing(
                                                            `status.${status}`,
                                                        ),
                                                    }),
                                                ),
                                            onError: (error) =>
                                                gooeyToast.error(
                                                    t('recheck'),
                                                    message(error),
                                                ),
                                        })
                                    }
                                >
                                    {t('recheck')}
                                </Button>
                            )}
                        </TableCell>
                    </TableRow>
                ))}
            </TableBody>
        </Table>
    );
}
