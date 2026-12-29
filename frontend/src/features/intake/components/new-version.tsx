import { useTranslations } from 'next-intl';
import Link from 'next/link';
import type { PackageItem } from '../api/packages';
import { StateBadge } from './state-badge';

type Content = NonNullable<PackageItem['content']>;

/** What was changed since it was published, next to the published one it may replace. */
export function NewVersion({
    title,
    version,
    href,
}: {
    title: string;
    version: NonNullable<Content['newVersion']>;
    /** Missing when this person cannot read it. */
    href?: string;
}) {
    const t = useTranslations('intake');
    return (
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-semibold">
            {href ? (
                <Link
                    href={href}
                    aria-label={t('openNewVersion', { title })}
                    className="text-brand-text focus-visible:ring-ring/50 rounded-md underline-offset-4 outline-none hover:underline focus-visible:ring-[3px]"
                >
                    {t('newVersion')}
                </Link>
            ) : (
                t('newVersion')
            )}
            <StateBadge state={version.state} />
        </p>
    );
}
