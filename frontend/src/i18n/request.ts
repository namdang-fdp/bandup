import { cookies } from 'next/headers';
import { getRequestConfig } from 'next-intl/server';
import { defaultLocale, isLocale, LOCALE_COOKIE } from './locale';

export default getRequestConfig(async () => {
    const cookie = (await cookies()).get(LOCALE_COOKIE)?.value;
    const locale = isLocale(cookie) ? cookie : defaultLocale;
    return {
        locale,
        messages: (await import(`../../messages/${locale}.json`)).default,
        // Fixed, so the server and the browser print the same times.
        timeZone: 'Asia/Ho_Chi_Minh',
    };
});
