import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { OpenPage } from '@/components/open-page';
import { StatusScreen } from '@/components/status-screen';
import { Button } from '@/components/ui/button';
import type { Deck, Direction, VocabCard } from '../api/decks';
import { useAnswerQueue, type AnswerQueue } from '../hooks/use-answer-queue';
import { useAskable, useDeck, useStudied } from '../hooks/use-decks';

export type Study = {
    /** With the answers that still wait in this browser. */
    deck: Deck;
    /** Those that can be asked here. */
    cards: VocabCard[];
    direction: Direction;
    queue: AnswerQueue;
    /** What the page around the questions is called and where it leads out. */
    title: string;
    exit: { href: string; text: string };
    /** Starts over with other cards. */
    again: () => void;
};

/** What the four ways to study share: the deck, the queue, and a deck that cannot be studied. */
export function StudyPage({
    id,
    direction,
    withOptions = false,
    children,
}: {
    id: string;
    direction: Direction;
    /** Leaves out cards for which the deck has too few other answers. */
    withOptions?: boolean;
    children: (study: Study) => ReactNode;
}) {
    const t = useTranslations('vocabulary');
    const queue = useAnswerQueue();
    const deck = useDeck(id);
    const [round, setRound] = useState(0);
    return (
        <OpenPage
            bare
            query={deck}
            back={{ href: `/decks/${id}`, text: t('back') }}
        >
            {(data) => (
                <Ready
                    key={round}
                    deck={data}
                    direction={direction}
                    withOptions={withOptions}
                    queue={queue}
                    again={() => setRound(round + 1)}
                >
                    {children}
                </Ready>
            )}
        </OpenPage>
    );
}

function Ready({
    deck,
    withOptions,
    children,
    ...rest
}: Omit<Study, 'cards' | 'title' | 'exit'> & {
    withOptions: boolean;
    children: (study: Study) => ReactNode;
}) {
    const t = useTranslations('vocabulary');
    const { direction, queue } = rest;
    const studied = useStudied(deck, queue.pending);
    const askableIds = useAskable(deck.items, direction);
    const cards = withOptions
        ? studied.items.filter(({ id }) => askableIds.has(id))
        : studied.items;
    if (!cards.length)
        return (
            <StatusScreen
                mood="sad"
                title={t('study.emptyTitle')}
                text={t(deck.items.length ? 'modes.locked' : 'study.emptyText')}
            >
                <Button asChild>
                    <Link href={`/decks/${deck.id}`}>{t('back')}</Link>
                </Button>
            </StatusScreen>
        );
    return children({
        deck: studied,
        cards,
        title: deck.title,
        exit: { href: `/decks/${deck.id}`, text: t('study.exit') },
        ...rest,
    });
}
