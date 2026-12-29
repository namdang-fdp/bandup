import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
    applySecurityAction,
    cancelErasure,
    clearPublicPage,
    getErasure,
    getErasurePreview,
    getMember,
    grantRole,
    orderErasure,
    retryErasure,
    revokeRole,
    type Erasure,
    type Role,
} from '../api/admin';
import { publicPageKey } from './use-identity';

const usersKey = 'users';
/** The pages for managing show the same person. */
const refresh = (queries: ReturnType<typeof useQueryClient>) => {
    for (const key of [usersKey, 'admin'])
        void queries.invalidateQueries({ queryKey: [key] });
};

export const useMember = (id: string) =>
    useQuery({
        queryKey: [usersKey, 'one', id],
        queryFn: () => getMember(id),
    });

export function useChangeRole() {
    const queries = useQueryClient();
    return useMutation({
        mutationFn: (change: { userId: string; role: Role; revoke: boolean }) =>
            (change.revoke ? revokeRole : grantRole)(
                change.userId,
                change.role,
            ),
        onSuccess: () => refresh(queries),
    });
}

export function useClearPublicPage() {
    const queries = useQueryClient();
    return useMutation({
        mutationFn: clearPublicPage,
        onSuccess: () => {
            refresh(queries);
            void queries.invalidateQueries({ queryKey: [publicPageKey] });
        },
    });
}

/** For useAuthAction, which keeps no trace of the code. */
export function useSecurityAction(userId: string) {
    const queries = useQueryClient();
    return async (request: Parameters<typeof applySecurityAction>[1]) => {
        await applySecurityAction(userId, request);
        refresh(queries);
    };
}

const erasureKey = (userId: string) => [usersKey, 'erasure', userId];

/** Asks again on its own while something is about to change. */
export const useErasure = (userId: string) =>
    useQuery({
        queryKey: erasureKey(userId),
        queryFn: () => getErasure(userId),
        refetchInterval: ({ state }) => pace[state.data?.status ?? 'DONE'],
    });
const pace: Record<Erasure['status'], number | false> = {
    WAITING: 60_000,
    RUNNING: 5_000,
    // Somebody else may have started it again.
    FAILED: 15_000,
    DONE: false,
    CANCELLED: false,
};

export const useErasurePreview = (userId: string) =>
    useQuery({
        queryKey: [...erasureKey(userId), 'preview'],
        queryFn: () => getErasurePreview(userId),
        staleTime: 0,
        gcTime: 0,
    });

/** For useAuthAction, like useSecurityAction. */
export function useOrderErasure(userId: string) {
    const queries = useQueryClient();
    return async (request: Parameters<typeof orderErasure>[1]) => {
        await orderErasure(userId, request);
        refresh(queries);
    };
}

export function useCancelErasure(userId: string) {
    const queries = useQueryClient();
    return async (request: Parameters<typeof cancelErasure>[1]) => {
        await cancelErasure(userId, request);
        refresh(queries);
    };
}

export function useRetryErasure(userId: string) {
    const queries = useQueryClient();
    return useMutation({
        mutationFn: () => retryErasure(userId),
        onSettled: () => refresh(queries),
    });
}
