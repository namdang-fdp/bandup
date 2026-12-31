import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
    AccessibilityInfo,
    Animated,
    Pressable,
    StyleSheet,
    View,
} from 'react-native';
import { useTranslations } from 'use-intl';
import { Text } from '~/components/text';
import { colors, radius, shadow, space, touch } from '~/theme';
import type { Direction, VocabCard } from './api';
import { useAnswerTime } from './hooks';
import { CardAnswer, Prompt } from './word';

const grades = [
    { rating: 'AGAIN', color: 'destructive' },
    { rating: 'HARD', color: 'warning' },
    { rating: 'GOOD', color: 'success' },
] as const;
type Rating = (typeof grades)[number]['rating'];

/** One card to turn over, and then to say how well it was remembered. */
export function FlipQuestion({
    card,
    direction,
    days,
    onGrade,
    frame,
}: {
    card: VocabCard;
    direction: Direction;
    /** When the word comes back after each grade, if that is known. */
    days?: Record<Rating, number>;
    onGrade: (rating: Rating, durationMs?: number) => void;
    frame: (content: ReactNode, foot: ReactNode) => ReactNode;
}) {
    const t = useTranslations('vocabulary');
    const due = useTranslations('wordReview.due');
    const [flipped, flip] = useState(false);
    // Turning it back must not take the grades away.
    const [seen, see] = useState(false);
    const time = useAnswerTime();
    const { turn, style } = useTurn(() => {
        flip(!flipped);
        see(true);
    });
    return frame(
        <Animated.View style={[styles.holder, style]}>
            <Pressable
                accessibilityRole="button"
                accessibilityHint={t('deck.flip')}
                accessibilityLiveRegion="polite"
                onPress={turn}
                testID="flip"
                style={styles.card}
            >
                <Prompt card={card} direction={direction} />
                {flipped ? (
                    <>
                        <View style={styles.line} />
                        <CardAnswer card={card} direction={direction} />
                    </>
                ) : (
                    <Text variant="caption" color="mutedForeground" center>
                        {t('deck.flip')}
                    </Text>
                )}
            </Pressable>
        </Animated.View>,
        seen && (
            <>
                <Text variant="strong" center>
                    {t('flip.question')}
                </Text>
                <View style={styles.grades}>
                    {grades.map(({ rating, color }) => (
                        <Pressable
                            key={rating}
                            accessibilityRole="button"
                            onPress={() => onGrade(rating, time())}
                            testID={`grade-${rating}`}
                            style={({ pressed }) => [
                                styles.grade,
                                { backgroundColor: colors[`${color}Soft`] },
                                pressed && styles.pressed,
                            ]}
                        >
                            <Text variant="label" color={color} center>
                                {t(`flip.${rating}`)}
                            </Text>
                            {days && (
                                <Text variant="caption" color={color} center>
                                    {days[rating]
                                        ? due('in', { days: days[rating] })
                                        : due('today')}
                                </Text>
                            )}
                        </Pressable>
                    ))}
                </View>
            </>
        ),
    );
}

/** Turns the card to its edge, changes what is on it, and turns it back. */
function useTurn(change: () => void) {
    const [angle] = useState(() => new Animated.Value(0));
    const still = useRef(false);
    useEffect(() => {
        void AccessibilityInfo.isReduceMotionEnabled().then((reduced) => {
            still.current = reduced;
        });
    }, []);
    const move = (toValue: number) =>
        Animated.timing(angle, {
            toValue,
            duration: 110,
            useNativeDriver: true,
        });
    return {
        turn() {
            if (still.current) return change();
            move(1).start(() => {
                change();
                move(0).start();
            });
        },
        style: {
            transform: [
                { perspective: 1200 },
                {
                    rotateX: angle.interpolate({
                        inputRange: [0, 1],
                        outputRange: ['0deg', '90deg'],
                    }),
                },
            ],
        },
    };
}

const styles = StyleSheet.create({
    holder: { flexGrow: 1 },
    card: {
        flexGrow: 1,
        minHeight: 280,
        alignItems: 'center',
        justifyContent: 'center',
        gap: space(3),
        padding: space(6),
        borderRadius: radius.xl,
        backgroundColor: colors.card,
        ...shadow.card,
    },
    line: {
        alignSelf: 'stretch',
        height: 1,
        marginVertical: space(2),
        backgroundColor: colors.border,
    },
    grades: { flexDirection: 'row', gap: space(2) },
    grade: {
        flex: 1,
        minHeight: touch + 8,
        justifyContent: 'center',
        paddingHorizontal: space(2),
        paddingVertical: space(2),
        borderRadius: radius.lg,
    },
    pressed: { opacity: 0.7 },
});
