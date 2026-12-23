import { ArrowUpRight } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';

/** An account, or the way back to it. */
export function AccountLink({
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
            className={className}
        >
            {t(signedIn ? 'account' : 'signUp')}
        </Link>
    );
}

/** The one thing the page asks for. */
export function StartButton({ signedIn }: { signedIn: boolean }) {
    const t = useTranslations('landing.nav');
    return (
        <Link
            href={signedIn ? '/account' : '/auth/register'}
            prefetch={false}
            className="btn start"
        >
            {t(signedIn ? 'account' : 'start')}
            <ArrowUpRight aria-hidden="true" />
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
