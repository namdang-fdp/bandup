import { ArrowUpRight } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import type { ComponentProps } from 'react';
import { Button } from '@/components/ui/button';

const target = (signedIn: boolean) =>
    signedIn ? '/account' : '/auth/register';

/** An account, or for someone who has one, the way back in. */
export function AccountLink({
    signedIn,
    ...props
}: { signedIn: boolean } & Omit<ComponentProps<typeof Link>, 'href'>) {
    const t = useTranslations('landing.nav');
    return (
        <Link href={target(signedIn)} prefetch={false} {...props}>
            {t(signedIn ? 'account' : 'signUp')}
        </Link>
    );
}

/** The one thing the page asks for. */
export function StartButton({ signedIn }: { signedIn: boolean }) {
    const t = useTranslations('landing.nav');
    return (
        <Button
            asChild
            className="start h-15 gap-3.5 pr-2.5 pl-7 text-[1.1875rem]"
        >
            <Link href={target(signedIn)} prefetch={false}>
                {t(signedIn ? 'account' : 'start')}
                <ArrowUpRight aria-hidden="true" />
            </Link>
        </Button>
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
