import {
    keepPreviousData,
    useMutation,
    useQuery,
    useQueryClient,
} from '@tanstack/react-query';
import { apiClient } from '@/lib/api/client';
import type { components, operations } from '@/lib/api/schema';
import { planKey } from './use-my-plan';

type Schemas = components['schemas'];
export type AdminOrder = Schemas['AdminOrderResponse'];
export type OrderStatus = AdminOrder['status'];
export type UserPlan = Schemas['UserPlanResponse'];

const root = '/admin/billing';
const ordersKey = 'adminOrders';
const plansKey = 'adminPlans';
const user = (id: string) => `${root}/users/${encodeURIComponent(id)}/plan`;

export const useAdminOrders = (
    params: NonNullable<operations['orders']['parameters']['query']>,
) =>
    useQuery({
        queryKey: [ordersKey, params],
        queryFn: () =>
            apiClient
                .get<{ data: AdminOrder[]; meta: { total: number } }>(
                    `${root}/orders`,
                    { params },
                )
                .then(({ data }) => data),
        placeholderData: keepPreviousData,
    });

/** Names of the buyers on one page of orders. */
export const useBuyers = (ids: string[], enabled: boolean) =>
    useQuery({
        queryKey: ['users', 'names', ids],
        enabled: enabled && ids.length > 0,
        queryFn: () =>
            apiClient
                .get<{ data: Schemas['UserResponse'][] }>('/admin/users', {
                    params: { ids: ids.join(), size: ids.length },
                })
                .then(
                    ({ data }) =>
                        new Map(
                            data.data.map(({ id, displayName }) => [
                                id,
                                displayName,
                            ]),
                        ),
                ),
    });

export const useRefundCheck = (orderId: string) =>
    useQuery({
        // Not under the orders: after a refund there is nothing left to check.
        queryKey: ['adminRefundCheck', orderId],
        // Uses go on while the list is open, so every dialog asks again.
        staleTime: 0,
        queryFn: () =>
            apiClient
                .get<{ data: Schemas['RefundCheckResponse'] }>(
                    `${root}/orders/${encodeURIComponent(orderId)}/refund-check`,
                )
                .then(({ data }) => data.data),
    });

/** Orders and plans change together: a refund takes the bought time away. */
function useRefresh() {
    const queries = useQueryClient();
    return () => {
        for (const key of [[ordersKey], [plansKey], planKey, ['admin']])
            void queries.invalidateQueries({ queryKey: key });
    };
}

export const useRecordRefund = () =>
    useMutation({
        mutationFn: (orderId: string) =>
            apiClient.post(
                `${root}/orders/${encodeURIComponent(orderId)}/refund`,
            ),
        onSettled: useRefresh(),
    });

/** Asks payOS what became of an order, for when its message never came. */
export const useRecheck = () =>
    useMutation({
        mutationFn: (orderId: string) =>
            apiClient
                .post<{ data: AdminOrder }>(
                    `${root}/orders/${encodeURIComponent(orderId)}/check`,
                )
                .then(({ data }) => data.data),
        onSettled: useRefresh(),
    });

export const useUserPlans = (ids: string[], enabled: boolean) =>
    useQuery({
        queryKey: [plansKey, ids],
        enabled: enabled && ids.length > 0,
        queryFn: () =>
            apiClient
                .get<{ data: UserPlan[] }>(`${root}/plans`, {
                    params: { userIds: ids.join() },
                })
                .then(
                    ({ data }) =>
                        new Map(data.data.map((plan) => [plan.userId, plan])),
                ),
    });

/** Grants a plan, or takes the current one away without a request. */
export const useChangePlan = (userId: string) =>
    useMutation({
        mutationFn: (request: Schemas['GrantPlanRequest'] | null) =>
            request
                ? apiClient.put(user(userId), request)
                : apiClient.delete(user(userId)),
        onSettled: useRefresh(),
    });
