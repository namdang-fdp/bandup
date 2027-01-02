import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslations } from 'use-intl';
import {
    answerOf,
    optionsFor,
    promptOf,
} from '../../../../frontend/src/features/vocabulary/utils/choices';
import { Button } from '~/components/button';
import { Text } from '~/components/text';
import { colors, radius, space, touch } from '~/theme';
import type { NewAnswer } from './answer-queue';
import type { Direction, VocabCard } from './api';
import { choiceAnswer } from './grading';
import { useAnswerTime } from './hooks';
import { Example, Prompt, Verdict } from './word';

/** Picking the answer out of four, and hearing at once whether it was right. */
export function ChoiceQuestion({
    card,
    cards,
    direction,
    onAnswer,
    onNext,
    frame,
}: {
    card: VocabCard;
    /** Where the wrong answers come from. */
    cards: VocabCard[];
    direction: Direction;
    onAnswer: (answer: NewAnswer) => void;
    onNext: (right: boolean) => void;
    frame: (content: ReactNode, foot: ReactNode) => ReactNode;
}) {
    const t = useTranslations('vocabulary');
    // Kept: another card may go or change while this one is on screen.
    const [options] = useState(
        () => optionsFor(card, cards, direction) ?? [card],
    );
    const [picked, setPicked] = useState<VocabCard | null>(null);
    const time = useAnswerTime();
    const right = picked?.id === card.id;
    return frame(
        <>
            <View style={styles.head}>
                <Text variant="caption" color="mutedForeground" center>
                    {t(`choice.${direction}`)}
                </Text>
                <Prompt card={card} direction={direction} />
            </View>
            <View style={styles.options}>
                {options.map((option, place) => {
                    const isRight = !!picked && option.id === card.id;
                    const isWrong = option === picked && !isRight;
                    return (
                        <Pressable
                            key={option.id}
                            testID={`option-${place + 1}`}
                            accessibilityRole="button"
                            accessibilityState={{ disabled: !!picked }}
                            disabled={!!picked}
                            onPress={() => {
                                setPicked(option);
                                onAnswer(
                                    choiceAnswer(
                                        card,
                                        option,
                                        direction,
                                        time(),
                                    ),
                                );
                            }}
                            style={({ pressed }) => [
                                styles.option,
                                pressed && styles.pressed,
                                isRight && styles.right,
                                isWrong && styles.wrong,
                            ]}
                        >
                            <Text variant="strong" style={styles.words}>
                                {answerOf(option, direction)}
                            </Text>
                            {(isRight || isWrong) && (
                                <Text
                                    variant="caption"
                                    color={isRight ? 'success' : 'destructive'}
                                >
                                    {t(
                                        isRight
                                            ? 'choice.rightAnswer'
                                            : 'choice.yours',
                                    )}
                                </Text>
                            )}
                        </Pressable>
                    );
                })}
            </View>
            {picked && (
                <Verdict right={right}>
                    <Text>
                        {right && `${t('study.right')}. `}
                        {t.rich('choice.answer', {
                            b: (text) => <Text variant="strong">{text}</Text>,
                            prompt: promptOf(card, direction),
                            answer: answerOf(card, direction),
                        })}
                        {!right && ` ${t('study.comesBack')}`}
                    </Text>
                    <Example card={card} />
                </Verdict>
            )}
        </>,
        picked && (
            <Button onPress={() => onNext(right)} testID="next">
                {t('study.next')}
            </Button>
        ),
    );
}

const styles = StyleSheet.create({
    head: { gap: space(2), paddingVertical: space(3) },
    options: { gap: space(3) },
    option: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: space(3),
        minHeight: touch + 12,
        paddingHorizontal: space(4),
        paddingVertical: space(3),
        borderRadius: radius.md,
        borderWidth: 2,
        borderColor: colors.input,
        backgroundColor: colors.card,
    },
    words: { flex: 1 },
    pressed: { backgroundColor: colors.accent },
    right: { borderColor: colors.success, backgroundColor: colors.successSoft },
    wrong: {
        borderColor: colors.destructive,
        backgroundColor: colors.destructiveSoft,
    },
});
