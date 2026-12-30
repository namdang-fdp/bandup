import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState, type ComponentType } from 'react';
import { useTranslations } from 'use-intl';
import { Button } from '~/components/button';
import { Empty, Load } from '~/components/load';
import type { Deck, Direction } from '~/features/vocabulary/api';
import { useDeck, usePlayable, useStudied } from '~/features/vocabulary/hooks';
import { Match } from '~/features/vocabulary/match';
import { modes, type Mode } from '~/features/vocabulary/modes';
import {
    useAnswerQueue,
    useSendOnLeave,
} from '~/features/vocabulary/queue-provider';
import {
    Choice,
    Flip,
    Gaps,
    Typing,
    type Study,
} from '~/features/vocabulary/study';

const rounds: Record<Mode, ComponentType<{ study: Study }>> = {
    flip: Flip,
    choice: Choice,
    type: Typing,
    cloze: Gaps,
    match: Match,
};

/** What the ways to study share: the deck, the queue, and a deck that cannot be studied. */
export default function StudyPage() {
    const { id, mode, direction } = useLocalSearchParams<{
        id: string;
        mode: Mode;
        direction?: Direction;
    }>();
    const [round, setRound] = useState(0);
    const query = useDeck(id);
    useSendOnLeave(useAnswerQueue());
    if (!(mode in rounds))
        return <Redirect href={{ pathname: '/deck/[id]', params: { id } }} />;
    return (
        <Load query={query}>
            {(deck) => (
                <Ready
                    key={round}
                    deck={deck}
                    mode={mode}
                    direction={
                        modes[mode].oneWay ??
                        (direction === 'VI_EN' ? direction : 'EN_VI')
                    }
                    again={() => setRound(round + 1)}
                />
            )}
        </Load>
    );
}

function Ready({
    deck,
    mode,
    direction,
    again,
}: {
    deck: Deck;
    mode: Mode;
    direction: Direction;
    again: () => void;
}) {
    const t = useTranslations('vocabulary');
    const queue = useAnswerQueue();
    const { need } = modes[mode];
    const studied = useStudied(deck, queue.pending);
    const ids = usePlayable(deck.items, direction, need);
    const cards = studied.items.filter(({ id }) => ids.has(id));
    const Round = rounds[mode];
    if (!cards.length)
        return (
            <Empty
                title={t('study.emptyTitle')}
                text={t(
                    need && deck.items.length
                        ? `modes.locked.${need}`
                        : 'study.emptyText',
                )}
            >
                <Button onPress={() => router.back()}>{t('back')}</Button>
            </Empty>
        );
    return <Round study={{ deck: studied, cards, direction, queue, again }} />;
}
