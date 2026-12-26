import { Newspaper } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { Logo } from '@/components/logo';
import { Button } from '@/components/ui/button';
import { AccountLink, SignInLink } from './account-links';
import { News } from './news';

export function Header({
    signedIn,
    language,
}: {
    signedIn: boolean;
    language: React.ReactNode;
}) {
    const t = useTranslations('landing.nav');
    return (
        <header className="absolute inset-x-0 top-0 z-20">
            <News signedIn={signedIn} />
            <div className="flex items-center justify-between gap-4 px-5 py-4 md:px-12 md:py-6">
                <Logo className="h-8 w-auto object-contain object-left md:h-10" />
                <nav
                    aria-label={t('label')}
                    className="flex items-center gap-1 font-extrabold md:gap-6"
                >
                    <a href="#words" className="link max-lg:hidden">
                        {t('words')}
                    </a>
                    <a href="#daily" className="link max-lg:hidden">
                        {t('daily')}
                    </a>
                    <a href="#exam" className="link max-lg:hidden">
                        {t('exam')}
                    </a>
                    {/* The only one that leaves this page, and it is there on a phone too. */}
                    <Link href="/blog" prefetch={false} className="sign">
                        <Newspaper aria-hidden />
                        {t('blog')}
                    </Link>
                    {language}
                    {!signedIn && <SignInLink className="link max-md:hidden" />}
                    {/* A visitor on a phone has the big button right below. */}
                    <Button
                        asChild
                        className={signedIn ? 'max-md:px-4' : 'max-md:hidden'}
                    >
                        <AccountLink signedIn={signedIn} />
                    </Button>
                </nav>
            </div>
        </header>
    );
}
