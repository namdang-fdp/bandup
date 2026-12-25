import type { AxiosResponse } from 'axios';
import type { Locale } from '@/i18n/locale';
import { apiClient } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';
import type { PictureKind } from '../utils/picture';

type Schemas = components['schemas'];
export type Session = Schemas['Principal'];
export type Profile = Schemas['ProfileResponse'];
export type ProfileUpdate = Schemas['UpdateProfileRequest'];

const unwrap = <T>({ data }: AxiosResponse<{ data: T }>) => data.data;

export const getSession = () =>
    apiClient.get<{ data: Session }>('/auth/me').then(unwrap);

export const getProfile = () =>
    apiClient.get<{ data: Profile }>('/profile').then(unwrap);

export const updateProfile = (update: ProfileUpdate) =>
    apiClient.put<{ data: Profile }>('/profile', update).then(unwrap);

export const createUpload = (kind: PictureKind) =>
    apiClient
        .post<{ data: Schemas['PictureUploadResponse'] }>(
            `/profile/${kind}/uploads`,
        )
        .then(unwrap);

export const savePicture = (kind: PictureKind, uploadKey: string) =>
    apiClient
        .put<{ data: Profile }>(`/profile/${kind}`, { uploadKey })
        .then(unwrap);

export const deletePicture = (kind: PictureKind) =>
    apiClient.delete<{ data: Profile }>(`/profile/${kind}`).then(unwrap);

export const updatePublicPage = (update: Schemas['UpdatePublicPageRequest']) =>
    apiClient
        .put<{ data: Profile }>('/profile/public-page', update)
        .then(unwrap);

export const updateVisibility = (visible: boolean) =>
    apiClient
        .put<{ data: Profile }>('/profile/visibility', { visible })
        .then(unwrap);

export const getPublicPage = (handle: string) =>
    apiClient
        .get<{
            data: Schemas['PublicPageResponse'];
        }>(`/learners/${encodeURIComponent(handle)}`)
        .then(unwrap);

export const updateUiLocale = (uiLocale: Locale) =>
    apiClient
        .put<{ data: Profile }>('/profile/ui-locale', { uiLocale })
        .then(unwrap);
