import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useEffectEvent, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslations } from 'use-intl';
import { directions } from '../../../../../frontend/src/features/vocabulary/utils/progress';
import { Bu } from '~/components/bu';
import { Button } from '~/components/button';
import { Empty, Load } from '~/components/load';
import { Panel } from '~/components/panel';
import { Text } from '~/components/text';
import type { NewAnswer } from '~/features/vocabulary/answer-queue';
import type { Direction, DueWord } from '~/features/vocabulary/api';
import { FlipQuestion } from '~/features/vocabulary/flip';
import {
    useDue,
    useRound,
    useToday,
    type Round,
} from '~/features/vocabulary/hooks';
import {
    useAnswerQueue,
    useSendOnLeave,
    type AnswerQueue,
} from '~/features/vocabulary/queue-provider';
import { StudyFrame } from '~/features/vocabulary/study-frame';
import { TypeQuestion } from '~/features/vocabulary/typing';
import { WordList } from '~/features/vocabulary/word';
import { space } from '~/theme';

/** The server has every answer, or will not get them soon. Until then it would ask them again. */
const isSettled = ({ pending, state }: AnswerQueue) =>
    !pending.length || ['offline', 'failed', 'refused'].includes(state);

/** The words due today in one direction, from every deck: turned over, or typed in English. */
export default function ReviewPage() {
    const params = useLocalSearchParams<{ direction: Direction }>();
    const direction = params.direction === 'VI_EN' ? 'VI_EN' : 'EN_VI';
    const queue = useAnswerQueue();
    const [round, setRound] = useState(0);
    const settled = isSettled(queue);
    useSendOnLeave(queue);
    const send = useEffectEvent(queue.flush);
    // Answers of a moment ago wait up to ten seconds, which nobody should look at.
    useEffect(() => void send(), [round]);
    return (
        <Load
            key={`${direction}.${round}`}
            query={useDue(direction, round, settled)}
        >
            {(due) => (
                <Words
                    due={due}
                    direction={direction}
                    queue={queue}
                    again={() => setRound(round + 1)}
                />
            )}
        </Load>
    );
}

function Words({
    due,
    direction,
    queue,
    again,
}: {
    due: DueWord[];
    direction: Direction;
    queue: AnswerQueue;
    again: () => void;
}) {
    const t = useTranslations('wordReview.round');
    // Kept as it was handed out: an answer changes what is due, but not this round.
    const [words] = useState(() => {
        const known = new Set(
            queue.pending
                .filter(
                    ({ answer }) =>
                        answer.direction === direction &&
                        answer.rating !== 'AGAIN',
                )
                .map(({ answer }) => answer.itemId),
        );
        return new Map(
            due
                .filter(({ card }) => !known.has(card.id))
                .map((word) => [word.card.id, word]),
        );
    });
    const cards = [...words.values()].map(({ card }) => card);
    const round = useRound(cards, () => cards);
    const { card, step, missed } = round;
    if (!words.size)
        return (
            <Empty face="happy" title={t('emptyTitle')} text={t('emptyText')}>
                <Button onPress={() => router.back()}>{t('exit')}</Button>
            </Empty>
        );
    if (!card)
        return (
            <Done
                round={round}
                direction={direction}
                queue={queue}
                again={again}
            />
        );

    const { deckId, hardDays, goodDays, sameMeaning } = words.get(card.id)!;
    // Worked out before the first answer, so it no longer holds after a wrong one.
    const days = missed.includes(card)
        ? undefined
        : { AGAIN: 0, HARD: hardDays, GOOD: goodDays };
    const add = (answer: NewAnswer) => queue.add(deckId, [answer]);
    const frame = (content: React.ReactNode, foot: React.ReactNode) => (
        <StudyFrame exit={t('exit')} progress={round} foot={foot}>
            {content}
        </StudyFrame>
    );
    return (
        <View key={`${step}.${card.id}`} style={styles.page}>
            {direction === 'EN_VI' ? (
                <FlipQuestion
                    card={card}
                    direction={direction}
                    days={days}
                    frame={frame}
                    onGrade={(rating, durationMs) => {
                        add({
                            itemId: card.id,
                            direction,
                            activity: 'FLASHCARD',
                            rating,
                            durationMs,
                        });
                        round.next(rating !== 'AGAIN');
                    }}
                />
            ) : (
                <TypeQuestion
                    card={card}
                    cards={[
                        ...cards,
                        ...sameMeaning.map((term) => ({
                            term,
                            meaningVi: card.meaningVi,
                        })),
                    ]}
                    days={days}
                    frame={frame}
                    onAnswer={add}
                    onNext={round.next}
                />
            )}
        </View>
    );
}

function Done({
    round: { total, missed },
    direction,
    queue,
    again,
}: {
    round: Round;
    direction: Direction;
    queue: AnswerQueue;
    again: () => void;
}) {
    const t = useTranslations('wordReview');
    const name = useTranslations('vocabulary.direction');
    const send = useEffectEvent(queue.flush);
    useEffect(() => void send(), []);
    const today = useToday(!queue.pending.length);
    // Only once the answers of this round are counted.
    const counts = !queue.pending.length && !today.isFetching && today.data;
    const left = (of: Direction) =>
        (counts && counts.find((item) => item.direction === of)?.dueCount) || 0;
    const other = directions.find((item) => item !== direction)!;
    return (
        <StudyFrame
            exit={t('round.exit')}
            foot={
                <>
                    {left(other) > 0 && (
                        <Button
                            variant="secondary"
                            onPress={() =>
                                router.replace({
                                    pathname: '/review/[direction]',
                                    params: { direction: other },
                                })
                            }
                        >
                            {t('done.other', {
                                direction: name(other),
                                count: left(other),
                            })}
                        </Button>
                    )}
                    {left(direction) > 0 ? (
                        <Button onPress={again} testID="again">
                            {t('done.next', { count: left(direction) })}
                        </Button>
                    ) : (
                        <Button onPress={() => router.back()} testID="finish">
                            {t('round.exit')}
                        </Button>
                    )}
                </>
            }
        >
            <View style={styles.done}>
                <Bu face="celebrate" size={150} />
                <Text variant="h2" center>
                    {t('done.title')}
                </Text>
            </View>
            <View style={styles.counts}>
                {[
                    { text: t('done.good'), value: total - missed.length },
                    { text: t('done.soon'), value: missed.length },
                ].map(({ text, value }) => (
                    <Panel key={text} accessible style={styles.count}>
                        <Text variant="h1">{value}</Text>
                        <Text variant="strong" center>
                            {text}
                        </Text>
                    </Panel>
                ))}
            </View>
            <WordList
                title={t('done.missed', { count: missed.length })}
                cards={missed}
            />
        </StudyFrame>
    );
}

const styles = StyleSheet.create({
    page: { flex: 1 },
    done: { alignItems: 'center', gap: space(3), paddingTop: space(6) },
    counts: { flexDirection: 'row', gap: space(3) },
    count: { flex: 1, alignItems: 'center', gap: 0 },
});
