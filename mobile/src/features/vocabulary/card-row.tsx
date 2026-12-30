import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslations } from 'use-intl';
import { statusOf } from '../../../../frontend/src/features/vocabulary/utils/progress';
import { Text } from '~/components/text';
import { colors, radius, space, touch } from '~/theme';
import type { Direction, SharedDeck, VocabCard } from './api';

type AnyCard = Pick<
    VocabCard | SharedDeck['items'][number],
    'term' | 'meaningVi' | 'ipa'
>;
const looks = {
    new: 'mutedForeground',
    known: 'success',
    forgotten: 'destructive',
} as const;

/** A word with its meaning. My own cards also say whether I know them, and open to be changed. */
export function CardRow({
    card,
    direction,
    onPress,
}: {
    card: AnyCard | VocabCard;
    direction?: Direction;
    onPress?: () => void;
}) {
    const t = useTranslations('vocabulary');
    const status =
        direction && 'reviews' in card ? statusOf(card, direction) : null;
    return (
        <Pressable
            accessible
            accessibilityRole={onPress ? 'button' : undefined}
            accessibilityHint={onPress && t('deck.edit')}
            onPress={onPress}
            disabled={!onPress}
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
        >
            <View style={styles.words}>
                <Text variant="strong">
                    {card.term}
                    {!!card.ipa && (
                        <Text variant="caption" color="mutedForeground">
                            {`  ${card.ipa}`}
                        </Text>
                    )}
                </Text>
                <Text color="mutedForeground">{card.meaningVi}</Text>
            </View>
            {status && (
                <Text variant="caption" color={looks[status]}>
                    {t(`status.${status}`)}
                </Text>
            )}
        </Pressable>
    );
}

const styles = StyleSheet.create({
    row: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: space(3),
        minHeight: touch + 8,
        paddingHorizontal: space(4),
        paddingVertical: space(3),
        borderRadius: radius.md,
        backgroundColor: colors.card,
    },
    pressed: { backgroundColor: colors.accent },
    words: { flex: 1, gap: 2 },
});
