import { useLocale } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { writeLocaleCookie, type Locale } from '@/i18n/locale';
import { ApiError } from '@/lib/api/errors';
import { useUpdateUiLocale } from './use-identity';
import { useToast } from './use-toast';

export function useChangeLocale(signedIn: boolean) {
    const router = useRouter();
    const toast = useToast();
    const { mutate, isPending } = useUpdateUiLocale();
    const locale = useLocale();
    const [chosen, setChosen] = useState<Locale | null>(null);
    if (chosen === locale) setChosen(null); // The page caught up.

    function changeHere(next: Locale) {
        writeLocaleCookie(next);
        router.refresh();
    }

    return {
        /** The choice, shown before the page is rendered in it. */
        locale: chosen ?? locale,
        isPending,
        changeLocale(next: Locale) {
            setChosen(next);
            if (!signedIn) return changeHere(next);
            // LocaleSync applies the saved language once the profile holds it.
            mutate(next, {
                onError: (error) => {
                    if (error instanceof ApiError && error.status === 401) {
                        changeHere(next);
                    } else {
                        setChosen(null);
                        toast.error(error);
                    }
                },
            });
        },
    };
}
