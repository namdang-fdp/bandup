'use client';

import { Brain, Layers } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { ListState } from '@/components/list-state';
import { StatTile } from '@/components/stat-tile';
import { useDecks } from '../hooks/use-decks';

/** Known words and decks. One page holds every deck: 100 is the most a learner can have. */
export function WordCount() {
    const t = useTranslations('vocabulary.stats');
    return (
        <ListState query={useDecks({ size: 100 })} rows={1}>
            {({ data, meta: { total } }) => {
                if (!total)
                    return (
                        <StatTile
                            href="/decks?tab=mine"
                            icon={Layers}
                            text={t('first')}
                        />
                    );
                const known = data.reduce(
                    (sum, deck) => sum + deck.knownCount,
                    0,
                );
                return (
                    <>
                        <StatTile
                            href="/decks?tab=mine"
                            icon={Brain}
                            value={known}
                            text={t('known')}
                        />
                        <StatTile
                            href="/decks?tab=mine"
                            icon={Layers}
                            value={total}
                            text={t('decks')}
                        />
                    </>
                );
            }}
        </ListState>
    );
}
