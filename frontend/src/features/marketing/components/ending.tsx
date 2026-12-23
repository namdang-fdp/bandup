import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { site } from '@/config/site';
import { AccountButton, SignInLink } from './account-links';
import { Still } from './still';

export function Ending({ signedIn }: { signedIn: boolean }) {
    const t = useTranslations('landing.ending');
    return (
        <section className="ending">
            <Still name="hill-end" />
            <div className="climb-words">
                <h2>{t('title')}</h2>
                <p className="lead">{t('text')}</p>
                <AccountButton signedIn={signedIn} />
            </div>
        </section>
    );
}

export function Footer({ signedIn }: { signedIn: boolean }) {
    const t = useTranslations('landing');
    return (
        <footer className="footer">
            <Image
                src="/bandup-horizontal-reversed.svg"
                alt={site.name}
                width={150}
                height={40}
                unoptimized
                className="h-9 w-auto"
            />
            <p>
                {t('status')} {t('footer')}
            </p>
            {!signedIn && <SignInLink className="link" />}
        </footer>
    );
}
