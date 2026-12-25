import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '@/lib/api/errors';
import { sessionKey } from '@/providers/query-client';
import { sendToStorage } from '@/lib/api/storage';
import {
    createUpload,
    deletePicture,
    getProfile,
    getPublicPage,
    getSession,
    savePicture,
    updateProfile,
    updatePublicPage,
    updateUiLocale,
    updateVisibility,
    type Profile,
} from '../api/identity';
import type { PictureKind } from '../utils/picture';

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

/** Reads the profile again now, for links that no longer work. */
export function useReadProfile() {
    const queries = useQueryClient();
    return () =>
        queries.fetchQuery({
            queryKey: profileKey,
            queryFn: getProfile,
            staleTime: 0,
        });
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
export const useUpdatePublicPage = () => useProfileMutation(updatePublicPage);
export const useUpdateVisibility = () => useProfileMutation(updateVisibility);
export const useDeletePicture = (kind: PictureKind) =>
    useProfileMutation<void>(() => deletePicture(kind));
export const useSavePicture = (kind: PictureKind) =>
    useProfileMutation(async (picture: Blob) => {
        const form = await createUpload(kind);
        await sendToStorage(form, picture);
        return savePicture(kind, form.key);
    });

export const publicPageKey = 'public-page';

export function usePublicPage(handle: string) {
    return useQuery({
        queryKey: [publicPageKey, handle],
        queryFn: () => getPublicPage(handle),
    });
}
