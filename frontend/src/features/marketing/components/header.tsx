import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { site } from '@/config/site';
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
                <Image
                    src="/bandup-logo.svg"
                    alt={site.name}
                    width={150}
                    height={40}
                    unoptimized
                    className="h-8 w-auto md:h-10"
                />
                <nav
                    aria-label={t('label')}
                    className="flex items-center gap-6 font-extrabold"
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
                    {language}
                    {!signedIn && <SignInLink className="link max-md:hidden" />}
                    <AccountLink
                        signedIn={signedIn}
                        className="btn paper small max-md:hidden!"
                    />
                </nav>
            </div>
        </header>
    );
}
