import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
    applySecurityAction,
    clearPublicPage,
    getUsers,
    grantRole,
    revokeRole,
    type Role,
} from '../api/admin';
import { publicPageKey } from './use-identity';

const usersKey = 'users';

export const useUsers = (
    adminId: string,
    page: number,
    size: number,
    enabled: boolean,
) =>
    useQuery({
        queryKey: [usersKey, adminId, page],
        enabled,
        queryFn: () => getUsers(page, size),
    });

export function useChangeRole() {
    const queries = useQueryClient();
    return useMutation({
        mutationFn: (change: { userId: string; role: Role; revoke: boolean }) =>
            (change.revoke ? revokeRole : grantRole)(
                change.userId,
                change.role,
            ),
        onSuccess: () =>
            void queries.invalidateQueries({ queryKey: [usersKey] }),
    });
}

export function useClearPublicPage() {
    const queries = useQueryClient();
    return useMutation({
        mutationFn: clearPublicPage,
        onSuccess: () => {
            void queries.invalidateQueries({ queryKey: [usersKey] });
            void queries.invalidateQueries({ queryKey: [publicPageKey] });
        },
    });
}

/** For useAuthAction, which keeps no trace of the code. */
export function useSecurityAction(userId: string) {
    const queries = useQueryClient();
    return async (request: Parameters<typeof applySecurityAction>[1]) => {
        await applySecurityAction(userId, request);
        void queries.invalidateQueries({ queryKey: [usersKey] });
    };
}
