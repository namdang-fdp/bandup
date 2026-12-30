import { Image } from 'expo-image';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslations } from 'use-intl';
import { ProgressBar } from '~/components/progress-bar';
import { Sticker } from '~/components/sticker';
import { Text } from '~/components/text';
import { colors, radius, shadow, space } from '~/theme';
import type { DeckSummary, SharedDeckSummary } from './api';

/** One deck of a shelf, with how much of it is known or that it is saved already. */
export function DeckRow({
    deck,
    onPress,
}: {
    deck: DeckSummary | SharedDeckSummary;
    onPress: () => void;
}) {
    const t = useTranslations();
    const { title, coverUrl, itemCount: count, topic } = deck;
    const mine = 'knownCount' in deck;
    const facts = [
        mine
            ? t('vocabulary.counts', { count, known: deck.knownCount })
            : t('vocabulary.shared.count', { count }),
        topic && t(`content.topic.${topic}`),
    ].filter(Boolean);
    return (
        <Pressable
            accessibilityRole="button"
            onPress={onPress}
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
        >
            <View style={styles.cover}>
                {coverUrl ? (
                    <Image source={coverUrl} style={styles.picture} />
                ) : (
                    <Sticker name="cards" size={36} />
                )}
            </View>
            <View style={styles.words}>
                <Text variant="strong" numberOfLines={3}>
                    {title}
                </Text>
                <Text variant="caption" color="mutedForeground">
                    {facts.join(' · ')}
                </Text>
                {mine && count > 0 && (
                    <ProgressBar share={deck.knownCount / count} />
                )}
                {!mine && deck.savedDeckId && (
                    <Text variant="caption" color="success">
                        {t('vocabulary.discover.saved')}
                    </Text>
                )}
            </View>
        </Pressable>
    );
}

const styles = StyleSheet.create({
    row: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: space(4),
        padding: space(4),
        borderRadius: radius.lg,
        backgroundColor: colors.card,
        ...shadow.card,
    },
    pressed: { backgroundColor: colors.accent },
    cover: {
        width: 60,
        height: 60,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        borderRadius: radius.md,
        backgroundColor: colors.brand,
    },
    picture: { width: '100%', height: '100%' },
    words: { flex: 1, gap: space(1.5) },
});
