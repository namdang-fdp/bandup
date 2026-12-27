import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
    applySecurityAction,
    clearPublicPage,
    getMember,
    grantRole,
    revokeRole,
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
