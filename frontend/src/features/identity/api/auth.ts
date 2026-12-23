import type { AxiosResponse } from 'axios';
import { authClient } from '@/lib/api/client';
import { toApiError } from '@/lib/api/errors';

// Better Auth is not in Spring's openapi.json, so these follow auth/src by hand.
export type SignInResult = {
    success?: boolean;
    twoFactorRequired?: boolean;
    /** An administrator removed the old factor; nothing else works until there is a new one. */
    twoFactorSetupRequired?: boolean;
};
export type SecurityOverview = {
    providers: string[];
    twoFactor: boolean;
    sessions: DeviceSession[];
};
export type DeviceSession = {
    id: string;
    current: boolean;
    userAgent: string | null;
    createdAt: string;
    expiresAt: string;
};
/** Current password and, with two-step verification on, a code. */
export type Proof = { password?: string; code?: string };

const unwrap = <T>({ data }: AxiosResponse<T>) => data;

export const signIn = (values: { email: string; password: string }) =>
    authClient.post<SignInResult>('/sign-in/email', values).then(unwrap);
export const signUp = (values: {
    name: string;
    email: string;
    password: string;
}) => authClient.post('/sign-up/email', values).then(unwrap);
export const signOut = () => authClient.post('/sign-out', {}).then(unwrap);
export const resendVerification = (email: string) =>
    authClient.post('/send-verification-email', { email }).then(unwrap);
export const requestPasswordReset = (email: string) =>
    authClient.post('/request-password-reset', { email }).then(unwrap);
export const resetPassword = (values: { token: string; newPassword: string }) =>
    authClient.post('/reset-password', values).then(unwrap);
export const verifyTwoFactor = (code: string) =>
    authClient.post('/two-factor/verify', { code }).then(unwrap);

/** Leaves for the provider. Only the auth service decides where that is. */
export async function continueWith(provider: string, link = false) {
    const { url } = await authClient
        .post<{ url?: string }>(link ? '/link-social' : '/sign-in/social', {
            provider,
        })
        .then(unwrap);
    if (!url || new URL(url).protocol !== 'https:') throw toApiError(400);
    window.location.assign(url);
}

export const getSecurityOverview = () =>
    authClient.post<SecurityOverview>('/manage/list', {}).then(unwrap);
export const changePassword = (values: Proof & { newPassword: string }) =>
    authClient.post('/manage/password', values).then(unwrap);
export const changeEmail = (values: Proof & { email: string }) =>
    authClient.post('/manage/email', values).then(unwrap);
export const startTwoFactor = (values: Proof) =>
    authClient.post<{ uri: string }>('/manage/enroll', values).then(unwrap);
export const enableTwoFactor = (code: string) =>
    authClient
        .post<{ backupCodes: string[] }>('/manage/enable', { code })
        .then(unwrap);
export const disableTwoFactor = (values: Proof) =>
    authClient.post('/manage/disable', values).then(unwrap);
export const replaceBackupCodes = (code: string) =>
    authClient
        .post<{ backupCodes: string[] }>('/manage/regenerate', { code })
        .then(unwrap);
export const unlinkProvider = (values: Proof & { provider: string }) =>
    authClient.post('/manage/unlink', values).then(unwrap);
export const revokeSession = (id: string) =>
    authClient.post('/manage/revoke', { id }).then(unwrap);
export const revokeAllSessions = () =>
    authClient.post('/manage/revoke-all', {}).then(unwrap);
