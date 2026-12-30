import { useState, type ReactNode } from 'react';
import { Keyboard, StyleSheet, View } from 'react-native';
import { useTranslations } from 'use-intl';
import type { Cloze } from '../../../../frontend/src/features/vocabulary/utils/cloze';
import { plain } from '../../../../frontend/src/features/vocabulary/utils/text';
import { Button } from '~/components/button';
import { Text } from '~/components/text';
import { TextField } from '~/components/text-field';
import { space } from '~/theme';
import type { NewAnswer } from './answer-queue';
import type { VocabCard } from './api';
import { maxTerm } from './forms';
import { rateTyped, type TypedRating } from './grading';
import { useAnswerTime } from './hooks';
import { Example, Prompt, Verdict } from './word';

/** Typing the English word for a meaning, or the one that is missing in a sentence. */
export function TypeQuestion({
    card,
    cards,
    cloze,
    days,
    onAnswer,
    onNext,
    frame,
}: {
    card: VocabCard;
    /** What else could be typed: other words, some with the same meaning. */
    cards: Pick<VocabCard, 'term' | 'meaningVi'>[];
    cloze?: Cloze;
    /** When the word comes back after a slip and after a right answer, if that is known. */
    days?: { HARD: number; GOOD: number };
    onAnswer: (answer: NewAnswer) => void;
    onNext: (right: boolean) => void;
    frame: (content: ReactNode, foot: ReactNode) => ReactNode;
}) {
    const t = useTranslations('vocabulary');
    const due = useTranslations('wordReview.due');
    const [typed, type] = useState('');
    const [rating, rate] = useState<TypedRating>();
    /** Another word with the same meaning was typed: not a mistake, so nothing is recorded. */
    const [other, setOther] = useState(false);
    const time = useAnswerTime();
    const right = rating !== 'AGAIN';
    const near = rating === 'HARD';
    const word = cloze?.answer ?? card.term;

    function answer(rating: TypedRating, typedAnswer?: string) {
        Keyboard.dismiss();
        setOther(false);
        rate(rating);
        onAnswer({
            itemId: card.id,
            direction: 'VI_EN',
            activity: cloze ? 'CLOZE' : 'TYPING',
            rating,
            typedAnswer,
            durationMs: time(),
        });
    }
    function check() {
        if (rating || !plain(typed)) return;
        const verdict = rateTyped(typed, card, cards, cloze);
        if (verdict === 'other') setOther(true);
        else answer(verdict, typed);
    }
    return frame(
        <>
            <View style={styles.head}>
                {cloze ? (
                    <Gaps card={card} cloze={cloze} />
                ) : (
                    <Prompt card={card} direction="VI_EN" />
                )}
            </View>
            <TextField
                label={t(cloze ? 'cloze.label' : 'type.label')}
                value={typed}
                onChangeText={(text) => {
                    type(text);
                    setOther(false);
                }}
                editable={!rating}
                autoFocus
                maxLength={maxTerm}
                // Help from the keyboard would give the word away.
                autoComplete="off"
                autoCorrect={false}
                autoCapitalize="none"
                spellCheck={false}
                importantForAutofill="no"
                returnKeyType="done"
                submitBehavior="submit"
                onSubmitEditing={check}
                testID="typed"
            />
            {other && (
                <Text
                    variant="strong"
                    color="warning"
                    accessibilityLiveRegion="polite"
                >
                    {t('type.other')}
                </Text>
            )}
            {rating && (
                <Verdict right={right} near={near}>
                    <Text>
                        {right &&
                            `${t(near ? (cloze ? 'cloze.near' : 'type.near') : 'study.right')}. `}
                        {t.rich('type.answer', {
                            b: (text) => <Text variant="strong">{text}</Text>,
                            term: word,
                        })}
                        {/* It is written for the word itself, not for another form. */}
                        {word === card.term && card.ipa && ` ${card.ipa}`}
                    </Text>
                    <Example card={card} />
                    {(!right || days) && (
                        <Text variant="caption">
                            {right
                                ? due('again', {
                                      days: days![near ? 'HARD' : 'GOOD'],
                                  })
                                : t('study.comesBack')}
                        </Text>
                    )}
                </Verdict>
            )}
        </>,
        rating ? (
            <Button onPress={() => onNext(right)} testID="next">
                {t('study.next')}
            </Button>
        ) : (
            <View style={styles.buttons}>
                <Button
                    variant="secondary"
                    onPress={() => answer('AGAIN')}
                    testID="give-up"
                    style={styles.button}
                >
                    {t('type.giveUp')}
                </Button>
                <Button
                    onPress={check}
                    disabled={!plain(typed)}
                    testID="check"
                    style={styles.button}
                >
                    {t('type.check')}
                </Button>
            </View>
        ),
    );
}

function Gaps({ card, cloze }: { card: VocabCard; cloze: Cloze }) {
    const t = useTranslations('vocabulary.cloze');
    return (
        <>
            <Text
                variant={card.exampleEn!.length > 120 ? 'lead' : 'h3'}
                center
                accessibilityLabel={cloze.parts.join(` ${t('gap')} `)}
            >
                {cloze.parts.join(' ______ ')}
            </Text>
            <Text color="mutedForeground" center>
                {card.exampleVi ?? card.meaningVi}
            </Text>
        </>
    );
}

const styles = StyleSheet.create({
    head: { gap: space(3), paddingVertical: space(3) },
    buttons: { flexDirection: 'row', gap: space(3) },
    button: { flex: 1 },
});
