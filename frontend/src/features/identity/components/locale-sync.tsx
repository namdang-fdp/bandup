'use client';

import { useLocale } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { isLocale, readLocaleCookie, writeLocaleCookie } from '@/i18n/locale';
import { useProfile, useUpdateUiLocale } from '../hooks/use-identity';

/** Makes this browser follow the profile's language. Render it only for signed-in users. */
export function LocaleSync() {
    const locale = useLocale();
    const router = useRouter();
    const { data: profile } = useProfile();
    const { mutate: saveLocale } = useUpdateUiLocale();
    const saved = profile?.uiLocale;

    useEffect(() => {
        if (saved === undefined) return;
        if (saved === null) {
            // Keep what the visitor picked before signing in. The default is not a choice.
            const chosen = readLocaleCookie();
            if (chosen) saveLocale(chosen);
        } else if (isLocale(saved) && saved !== locale) {
            writeLocaleCookie(saved);
            router.refresh();
        }
    }, [saved, locale, router, saveLocale]);

    return null;
}
