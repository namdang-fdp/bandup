import Image from 'next/image';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { site } from '@/config/site';
import { AccountLink, SignInLink, StartButton } from './account-links';
import { Still } from './still';

export function Ending({ signedIn }: { signedIn: boolean }) {
    const t = useTranslations('landing.ending');
    return (
        <section className="ending">
            <Still name="hill-end" />
            <div className="climb-words">
                <h2>{t('title')}</h2>
                <p className="lead">{t('text')}</p>
                <StartButton signedIn={signedIn} />
            </div>
        </section>
    );
}

/** Night under the street: where to go from here, and the way up once more. */
export function Footer({
    signedIn,
    selling,
}: {
    signedIn: boolean;
    /** The purchase policy is only linked while there is something to buy. */
    selling: boolean;
}) {
    const t = useTranslations('landing.footer');
    const nav = useTranslations('landing.nav');
    return (
        <footer className="footer">
            <div className="footer-top">
                <div>
                    <Image
                        src="/bandup-horizontal-reversed.svg"
                        alt={site.name}
                        width={150}
                        height={40}
                        unoptimized
                        className="-ml-1.5 h-11 w-auto"
                    />
                    <p className="footer-about">{t('about')}</p>
                </div>
                <nav aria-labelledby="footer-page">
                    <h2 id="footer-page">{t('page')}</h2>
                    <a href="#words">{nav('words')}</a>
                    <a href="#daily">{nav('daily')}</a>
                    <a href="#exam">{nav('exam')}</a>
                </nav>
                <nav aria-labelledby="footer-account">
                    <h2 id="footer-account">{t('account')}</h2>
                    <AccountLink signedIn={signedIn} />
                    {!signedIn && <SignInLink />}
                </nav>
                <p className="footer-note">
                    © {new Date().getFullYear()} {site.name} ·{' '}
                    <Link
                        href="/privacy"
                        prefetch={false}
                        className="underline underline-offset-4"
                    >
                        {t('privacy')}
                    </Link>
                    {selling && (
                        <>
                            {' · '}
                            <Link
                                href="/purchase-policy"
                                prefetch={false}
                                className="underline underline-offset-4"
                            >
                                {t('purchasePolicy')}
                            </Link>
                        </>
                    )}
                </p>
            </div>
            <div className="footer-stair">
                <p>
                    {t.rich('line', {
                        step: (word) => <span className="step">{word}</span>,
                    })}
                </p>
                <div className="step bu">
                    <p>{t('bu')}</p>
                    <Image
                        src="/bu-hello.svg"
                        alt=""
                        width={160}
                        height={160}
                        unoptimized
                    />
                </div>
            </div>
        </footer>
    );
}
