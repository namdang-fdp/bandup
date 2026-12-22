import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { LocaleSwitcher } from '@/features/identity/components/locale-switcher';
import { Landing } from '@/features/marketing/components/landing';
import { hasSessionCookie } from '@/lib/auth/session';

export default async function Page() {
    const t = await getTranslations('identity');
    const signedIn = await hasSessionCookie();
    return (
        <Landing>
            <Link
                className="font-bold underline"
                href={signedIn ? '/account' : '/auth/login'}
            >
                {signedIn ? t('profile') : t('signIn')}
            </Link>
            <LocaleSwitcher signedIn={signedIn} />
        </Landing>
    );
}
