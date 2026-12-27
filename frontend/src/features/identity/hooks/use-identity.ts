import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '@/lib/api/errors';
import { profileKey, useProfileMutation } from '@/lib/auth/profile';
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
} from '../api/identity';
import type { PictureKind } from '../utils/picture';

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
