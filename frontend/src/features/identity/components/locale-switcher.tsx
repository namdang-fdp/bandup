'use client';

import { useTranslations } from 'next-intl';
import { Flag } from '@/components/icons/flags';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { Locale } from '@/i18n/locale';
import { useChangeLocale } from '../hooks/use-change-locale';

const languages = {
    vi: { name: 'Tiếng Việt', flag: 'vn' },
    en: { name: 'English', flag: 'gb' },
} as const;

export function LocaleSwitcher({ signedIn }: { signedIn: boolean }) {
    const t = useTranslations('locale');
    const change = useChangeLocale(signedIn);
    const { locale, isPending } = change;
    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`${t('label')}: ${languages[locale].name}`}
                    aria-busy={isPending}
                    className="hover:bg-card/60"
                >
                    <Flag
                        code={languages[locale].flag}
                        className="h-5 w-7.5 rounded-[4px]"
                    />
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-44">
                <LocaleItems {...change} />
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

/**
 * The languages as menu items. Call useChangeLocale outside the menu: it closes on a choice, and an
 * unmounted hook could not report that saving failed.
 */
export function LocaleItems({
    locale,
    changeLocale,
}: Pick<ReturnType<typeof useChangeLocale>, 'locale' | 'changeLocale'>) {
    return (
        <DropdownMenuRadioGroup
            value={locale}
            onValueChange={(next) => changeLocale(next as Locale)}
        >
            {Object.entries(languages).map(([code, { name, flag }]) => (
                <DropdownMenuRadioItem key={code} value={code} lang={code}>
                    <Flag code={flag} />
                    {name}
                </DropdownMenuRadioItem>
            ))}
        </DropdownMenuRadioGroup>
    );
}

/** One item that names the other language, for a menu that holds more than languages. Same rule as LocaleItems. */
export function OtherLocaleItem({
    locale,
    changeLocale,
}: Parameters<typeof LocaleItems>[0]) {
    const other = locale === 'vi' ? 'en' : 'vi';
    const { name, flag } = languages[other];
    return (
        <DropdownMenuItem lang={other} onSelect={() => changeLocale(other)}>
            {/* As wide as the icons around it. */}
            <Flag code={flag} className="h-3 w-4 rounded-[2px]" />
            {name}
        </DropdownMenuItem>
    );
}
