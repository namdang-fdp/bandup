export const locales = ['vi', 'en'] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = 'vi';
export const LOCALE_COOKIE = 'NEXT_LOCALE';

export const isLocale = (value: unknown): value is Locale =>
    locales.includes(value as Locale);

/** The language this browser chose, or null when nobody chose one. */
export function readLocaleCookie(): Locale | null {
    const value = document.cookie
        .split('; ')
        .find((cookie) => cookie.startsWith(`${LOCALE_COOKIE}=`))
        ?.slice(LOCALE_COOKIE.length + 1);
    return isLocale(value) ? value : null;
}

/** Null forgets the choice; sign-out must do this for shared computers. */
export function writeLocaleCookie(locale: Locale | null) {
    const age = locale ? 60 * 60 * 24 * 365 : 0;
    document.cookie = `${LOCALE_COOKIE}=${locale ?? ''}; path=/; max-age=${age}; samesite=lax`;
}
