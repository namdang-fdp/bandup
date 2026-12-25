import type { AxiosResponse } from 'axios';
import type { Locale } from '@/i18n/locale';
import { apiClient } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';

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

export const createAvatarUpload = () =>
    apiClient
        .post<{ data: Schemas['AvatarUploadResponse'] }>(
            '/profile/avatar/uploads',
        )
        .then(unwrap);

export const saveAvatar = (uploadKey: string) =>
    apiClient
        .put<{ data: Profile }>('/profile/avatar', { uploadKey })
        .then(unwrap);

export const deleteAvatar = () =>
    apiClient.delete<{ data: Profile }>('/profile/avatar').then(unwrap);

export const updateUiLocale = (uiLocale: Locale) =>
    apiClient
        .put<{ data: Profile }>('/profile/ui-locale', { uiLocale })
        .then(unwrap);
