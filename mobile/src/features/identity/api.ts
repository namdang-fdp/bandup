import type { components } from '~/lib/api/schema';
import { http } from '~/lib/api/client';
import type { Locale } from '~/lib/i18n/locale';

type Schemas = components['schemas'];
export type Session = Schemas['Principal'];
export type Profile = Schemas['ProfileResponse'];
export type ProfileUpdate = Schemas['UpdateProfileRequest'];

// Better Auth is not in Spring's openapi.json, so these follow auth/src by hand.
export type SignInResult = {
    success?: boolean;
    twoFactorRequired?: boolean;
    /** An administrator removed the old factor; nothing else works until there is a new one. */
    twoFactorSetupRequired?: boolean;
};
export const signIn = (values: { email: string; password: string }) =>
    http.auth<SignInResult>('/sign-in/email', values);
export const signUp = (values: {
    name: string;
    email: string;
    password: string;
}) => http.auth('/sign-up/email', values);
export const signOut = () => http.auth('/sign-out');
export const resendVerification = (email: string) =>
    http.auth('/send-verification-email', { email });
export const requestPasswordReset = (email: string) =>
    http.auth('/request-password-reset', { email });
export const verifyTwoFactor = (code: string) =>
    http.auth('/two-factor/verify', { code });

export const getSession = () => http.get<Session>('/auth/me');
export const getProfile = () => http.get<Profile>('/profile');
export const updateProfile = (update: ProfileUpdate) =>
    http.write<Profile>('PUT', '/profile', update);
export const updateUiLocale = (uiLocale: Locale) =>
    http.write<Profile>('PUT', '/profile/ui-locale', { uiLocale });
