import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useTranslations } from 'use-intl';
import { ApiError } from '../../../../frontend/src/lib/api/errors';
import { toast } from '~/components/toast';
import { jar, syncSignedIn } from '~/lib/api/client';
import { useErrorMessage } from '~/lib/api/use-error-message';
import {
    chosenLocale,
    isLocale,
    setLocale,
    type Locale,
} from '~/lib/i18n/locale';
import {
    getProfile,
    getSession,
    signOut,
    updateUiLocale,
    type Profile,
} from './api';

export const profileKey = ['profile'];

export const useSession = () =>
    useQuery({ queryKey: ['session'], queryFn: getSession });
export const useProfile = () =>
    useQuery({ queryKey: profileKey, queryFn: getProfile });

export function useProfileMutation<T>(
    mutationFn: (value: T) => Promise<Profile>,
) {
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

/** Changes the language here at once and saves it for the site and the mails. */
export function useChangeLocale() {
    const { mutate } = useProfileMutation(updateUiLocale);
    const message = useErrorMessage();
    return (locale: Locale, before: Locale) => {
        setLocale(locale);
        mutate(locale, {
            onError: (error) => {
                setLocale(before);
                toast({ title: message(error), failed: true });
            },
        });
    };
}

/** Follows the language of the account, or saves the one chosen before signing in. */
export function useLocaleSync(saved: string | null | undefined) {
    const { mutate } = useProfileMutation(updateUiLocale);
    useEffect(() => {
        if (saved === undefined) return;
        const chosen = chosenLocale();
        if (isLocale(saved)) setLocale(saved);
        else if (chosen) mutate(chosen);
    }, [saved, mutate]);
}

export function useSignOut() {
    const t = useTranslations('identity.toast');
    const message = useErrorMessage();
    return useMutation({
        mutationFn: async () => {
            try {
                await signOut();
            } catch (error) {
                // Without a session there is nothing to end.
                if (!(error instanceof ApiError) || error.status !== 401)
                    throw error;
            }
            await jar.endSession();
        },
        onSuccess: () => {
            syncSignedIn();
            toast({
                title: t('signedOut.title'),
                text: t('signedOut.text'),
            });
        },
        onError: (error) => toast({ title: message(error), failed: true }),
    });
}
