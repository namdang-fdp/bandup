import Link from 'next/link';
import { useTranslations } from 'next-intl';

/** The one thing the page asks for: an account, or the way back to it. */
export function AccountButton({
    signedIn,
    className = '',
}: {
    signedIn: boolean;
    className?: string;
}) {
    const t = useTranslations('landing.nav');
    return (
        <Link
            href={signedIn ? '/account' : '/auth/register'}
            prefetch={false}
            className={`btn ${className}`}
        >
            {t(signedIn ? 'account' : 'signUp')}
        </Link>
    );
}

export function SignInLink({ className = '' }: { className?: string }) {
    const t = useTranslations('landing.nav');
    return (
        <Link href="/auth/login" prefetch={false} className={className}>
            {t('signIn')}
        </Link>
    );
}
