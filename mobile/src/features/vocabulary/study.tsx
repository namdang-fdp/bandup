import { useEffect, useEffectEvent, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslations } from 'use-intl';
import { clozeOf } from '../../../../frontend/src/features/vocabulary/utils/cloze';
import {
    isKnown,
    pickRound,
    roundSize,
} from '../../../../frontend/src/features/vocabulary/utils/progress';
import { Bu } from '~/components/bu';
import { Button } from '~/components/button';
import { Text } from '~/components/text';
import { space } from '~/theme';
import type { NewAnswer } from './answer-queue';
import type { Deck, Direction, VocabCard } from './api';
import { ChoiceQuestion } from './choice';
import { FlipQuestion } from './flip';
import { useRound, type Round } from './hooks';
import type { AnswerQueue } from './queue-provider';
import { StudyFrame } from './study-frame';
import { TypeQuestion } from './typing';
import { WordList } from './word';

export type Study = {
    /** With the answers that still wait on this phone. */
    deck: Deck;
    /** Those that can be asked here. */
    cards: VocabCard[];
    direction: Direction;
    queue: AnswerQueue;
    /** Starts over with other cards. */
    again: () => void;
};

type Ask = (question: {
    card: VocabCard;
    add: (answer: NewAnswer) => void;
    next: (right: boolean) => void;
    frame: (content: ReactNode, foot: ReactNode) => ReactNode;
}) => ReactNode;

/** Twenty cards, the forgotten ones first. What was wrong comes back at the end. */
function Questions({ study, ask }: { study: Study; ask: Ask }) {
    const t = useTranslations('vocabulary.study');
    const { deck, cards, direction, queue } = study;
    const round = useRound(cards, () => pickRound(cards, direction));
    const { card, step } = round;
    if (!card) return <RoundDone study={study} round={round} />;
    return (
        // A new question starts from nothing, also when the same card comes twice in a row.
        <View key={`${step}.${card.id}`} style={styles.page}>
            {ask({
                card,
                add: (answer) => queue.add(deck.id, [answer]),
                next: round.next,
                frame: (content, foot) => (
                    <StudyFrame exit={t('exit')} progress={round} foot={foot}>
                        {content}
                    </StudyFrame>
                ),
            })}
        </View>
    );
}

export const Flip = ({ study }: { study: Study }) => (
    <Questions
        study={study}
        ask={({ card, add, next, frame }) => (
            <FlipQuestion
                card={card}
                direction={study.direction}
                frame={frame}
                onGrade={(rating, durationMs) => {
                    add({
                        itemId: card.id,
                        direction: study.direction,
                        activity: 'FLASHCARD',
                        rating,
                        durationMs,
                    });
                    next(rating !== 'AGAIN');
                }}
            />
        )}
    />
);

export const Choice = ({ study }: { study: Study }) => (
    <Questions
        study={study}
        ask={({ card, add, next, frame }) => (
            <ChoiceQuestion
                card={card}
                cards={study.deck.items}
                direction={study.direction}
                onAnswer={add}
                onNext={next}
                frame={frame}
            />
        )}
    />
);

export const Typing = ({ study }: { study: Study }) => (
    <Questions
        study={study}
        ask={({ card, add, next, frame }) => (
            <TypeQuestion
                card={card}
                cards={study.deck.items}
                onAnswer={add}
                onNext={next}
                frame={frame}
            />
        )}
    />
);

export const Gaps = ({ study }: { study: Study }) => (
    <Questions
        study={study}
        ask={({ card, add, next, frame }) => (
            <TypeQuestion
                card={card}
                cards={study.deck.items}
                // The page only hands over cards with a gap.
                cloze={clozeOf(card) ?? undefined}
                onAnswer={add}
                onNext={next}
                frame={frame}
            />
        )}
    />
);

/** What a round brought, and the next one. */
function RoundDone({
    study: { deck, cards, queue, again },
    round: { total, missed },
}: {
    study: Study;
    round: Round;
}) {
    const t = useTranslations('vocabulary');
    const send = useEffectEvent(queue.flush);
    useEffect(() => void send(), []);
    return (
        <StudyFrame
            exit={t('study.exit')}
            foot={
                <Button onPress={again} testID="again">
                    {t('done.next', {
                        count: Math.min(cards.length, roundSize),
                    })}
                </Button>
            }
        >
            <View style={styles.done}>
                <Bu face="celebrate" size={150} />
                <Text variant="h2" center>
                    {t('done.title', { count: total })}
                </Text>
                <Text variant="lead" color="mutedForeground" center>
                    {t('done.text', {
                        right: total - missed.length,
                        known: deck.items.filter(isKnown).length,
                        count: deck.items.length,
                    })}
                </Text>
            </View>
            <WordList
                title={t('done.again', { count: missed.length })}
                cards={missed}
            />
        </StudyFrame>
    );
}

const styles = StyleSheet.create({
    page: { flex: 1 },
    done: {
        flexGrow: 1,
        alignItems: 'center',
        justifyContent: 'center',
        gap: space(3),
    },
});
