import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '@/lib/api/errors';
import { sessionKey } from '@/providers/query-client';
import {
    getProfile,
    getSession,
    updateProfile,
    updateUiLocale,
    type Profile,
} from '../api/identity';

const profileKey = ['profile'];

/** The signed-in user, or null for a guest. */
export function useSession() {
    return useQuery({
        queryKey: sessionKey,
        queryFn: () =>
            getSession().catch((error) => {
                if (error instanceof ApiError && error.status === 401) {
                    return null;
                }
                throw error;
            }),
    });
}

export function useProfile() {
    return useQuery({ queryKey: profileKey, queryFn: getProfile });
}

function useProfileMutation<T>(mutationFn: (value: T) => Promise<Profile>) {
    const queries = useQueryClient();
    return useMutation({
        mutationFn,
        // One write at a time, so the last choice wins.
        scope: { id: 'profile' },
        onSuccess: async (profile) => {
            // A read that started before this write would bring the old values back.
            await queries.cancelQueries({ queryKey: profileKey });
            queries.setQueryData(profileKey, profile);
        },
    });
}

export const useUpdateProfile = () => useProfileMutation(updateProfile);
export const useUpdateUiLocale = () => useProfileMutation(updateUiLocale);
