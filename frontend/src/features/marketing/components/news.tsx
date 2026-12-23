import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';

/** Where the newest thing that already works can be tried. `null` when there is nothing new: no promises here. */
const newest: string | null = '/auth/register';

export function News({ signedIn }: { signedIn: boolean }) {
    const t = useTranslations('landing.news');
    if (!newest) return null;
    return (
        <Link
            href={signedIn ? '/account/goal' : newest}
            prefetch={false}
            className="news"
        >
            <span className="new">{t('new')}</span>
            <span className="news-text">{t('text')}</span>
            <ArrowRight aria-hidden="true" />
        </Link>
    );
}
