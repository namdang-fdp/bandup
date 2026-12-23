import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getUsers, grantRole, revokeRole, type Role } from '../api/admin';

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
