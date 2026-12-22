'use client';

import { Globe } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { Locale } from '@/i18n/locale';
import { useChangeLocale } from '../hooks/use-change-locale';

const names: Record<Locale, string> = { vi: 'Tiếng Việt', en: 'English' };

export function LocaleSwitcher({ signedIn }: { signedIn: boolean }) {
    const t = useTranslations('locale');
    const { locale, changeLocale, isPending } = useChangeLocale(signedIn);

    return (
        <label className="border-input text-muted-foreground focus-within:ring-ring/50 inline-flex h-9 items-center gap-1.5 rounded-full border pr-2 pl-3 text-sm focus-within:ring-[3px]">
            <Globe className="size-4" aria-hidden="true" />
            <select
                name="locale"
                aria-label={t('label')}
                aria-busy={isPending}
                className="text-foreground bg-transparent font-medium outline-none"
                value={locale}
                onChange={(event) => changeLocale(event.target.value as Locale)}
            >
                {Object.entries(names).map(([value, name]) => (
                    <option key={value} value={value} lang={value}>
                        {name}
                    </option>
                ))}
            </select>
        </label>
    );
}
