import { useMutation, useQuery } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { apiClient } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';

export type Order = components['schemas']['OrderResponse'];
export type Plan = components['schemas']['PlanResponse'];
type Preview = components['schemas']['OrderPreviewResponse'];

export const ordersKey = ['billing', 'orders'];

const read = <T>(path: string) =>
    apiClient.get<{ data: T }>(path).then(({ data }) => data.data);

export const useOrders = () =>
    useQuery({
        queryKey: ordersKey,
        // shortcut: the 100 newest only, page the table once someone buys that often.
        queryFn: () => read<Order[]>('/billing/orders?size=100'),
    });

/** What paying now would do. Spring works out the dates and what is lost. */
export const usePreview = (planCode: string) =>
    useQuery({
        queryKey: ['billing', 'preview', planCode],
        queryFn: () =>
            read<Preview>(
                `/billing/orders/preview?planCode=${encodeURIComponent(planCode)}`,
            ),
        // An old answer could hide uses that would be lost now.
        gcTime: 0,
    });

export const useBuy = () =>
    useMutation({
        networkMode: 'always',
        mutationFn: (planCode: string) =>
            apiClient
                .post<{ data: Order }>('/billing/orders', { planCode })
                .then(({ data }) => data.data),
        onSuccess: (order) =>
            window.location.assign(
                order.checkoutUrl ?? `/account/plan/orders/${order.id}`,
            ),
    });

/** Asks Spring to ask payOS once, then follows the order while it is pending. */
export function useOrder(id: string) {
    const asked = useRef(false);
    const [openedAt] = useState(() => Date.now());
    const path = `/billing/orders/${encodeURIComponent(id)}`;
    return useQuery({
        queryKey: ['billing', 'order', id],
        queryFn: async () => {
            if (!asked.current) {
                asked.current = true;
                // When that fails, what Spring already knows is still worth showing.
                const checked = await apiClient
                    .post<{ data: Order }>(`${path}/check`)
                    .catch(() => null);
                if (checked) return checked.data.data;
            }
            return read<Order>(path);
        },
        gcTime: 0,
        // Not in a hidden tab: that is the default of TanStack Query.
        refetchInterval: ({ state }) =>
            state.data?.status === 'PENDING' &&
            (Date.now() - openedAt < 120_000 ? 3_000 : 15_000),
    });
}
