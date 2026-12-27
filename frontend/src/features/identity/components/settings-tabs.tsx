import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const pages = [
    { href: '/account/settings', text: 'general' },
    { href: '/account/security', text: 'security' },
    { href: '/account/tokens', text: 'tokens.tab' },
] as const;

export const isSettings = (path: string) =>
    pages.some(({ href }) => href === path);

/** Pages that read as one. Security keeps its address, for mails point there. */
export function SettingsTabs() {
    const t = useTranslations('identity');
    const path = usePathname();
    return (
        <nav
            aria-label={t('settings')}
            className="bg-muted flex gap-1 justify-self-start rounded-full p-1"
        >
            {pages.map(({ href, text }) => (
                <Link
                    key={href}
                    href={href}
                    aria-current={path === href ? 'page' : undefined}
                    className="text-muted-foreground aria-[current=page]:bg-card aria-[current=page]:text-brand-text focus-visible:ring-ring/50 rounded-full px-4 py-2 text-sm font-bold outline-none focus-visible:ring-[3px] aria-[current=page]:shadow-xs"
                >
                    {t(text)}
                </Link>
            ))}
        </nav>
    );
}
