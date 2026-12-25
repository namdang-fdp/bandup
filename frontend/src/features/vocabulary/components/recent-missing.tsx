'use client';

import { Languages } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Tile } from '@/components/tile';
import { useMissing } from '../hooks/use-ideas';
import { MissingWord } from './missing-word';

/** The last words written in Vietnamese. An extra: nothing at all until there are some. */
export function RecentMissing() {
    const t = useTranslations('ideas');
    const home = useTranslations('home');
    const terms = useMissing({ page: 0, size: 4 }).data?.data;
    if (!terms?.length) return null;
    return (
        <Tile
            look={{ icon: Languages, color: 'bg-brand-soft text-brand-text' }}
            title={t('missing')}
            link={{ href: '/ideas', text: home('all') }}
        >
            <ul className="grid gap-x-10 sm:grid-cols-2">
                {terms.map((term) => (
                    <MissingWord key={term.id} term={term} />
                ))}
            </ul>
        </Tile>
    );
}
