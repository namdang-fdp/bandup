import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslations } from 'use-intl';
import {
    directions,
    isKnown,
} from '../../../../../../frontend/src/features/vocabulary/utils/progress';
import { Button } from '~/components/button';
import { Segments } from '~/components/choices';
import { Pencil, Plus } from '~/components/icons';
import { Empty, Load } from '~/components/load';
import { ProgressBar } from '~/components/progress-bar';
import { Text } from '~/components/text';
import type { Deck, Direction } from '~/features/vocabulary/api';
import { CardRow } from '~/features/vocabulary/card-row';
import { useDeck, useStudied } from '~/features/vocabulary/hooks';
import { Modes } from '~/features/vocabulary/modes';
import { useAnswerQueue } from '~/features/vocabulary/queue-provider';
import { useRefresh } from '~/lib/use-refresh';
import { colors, space, touch } from '~/theme';

/** One of my decks: how to study it, and its cards. */
export default function DeckPage() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const t = useTranslations('vocabulary');
    const query = useDeck(id);
    return (
        <>
            <Stack.Screen
                options={{
                    headerRight: () =>
                        query.data && (
                            <Pressable
                                accessibilityRole="button"
                                accessibilityLabel={t('list.edit')}
                                testID="edit-deck"
                                onPress={() =>
                                    router.push({
                                        pathname: '/deck/[id]/edit',
                                        params: { id },
                                    })
                                }
                                style={styles.edit}
                            >
                                <Pencil size={22} color={colors.foreground} />
                            </Pressable>
                        ),
                }}
            />
            <Load query={query}>
                {(deck) => <Cards deck={deck} refetch={query.refetch} />}
            </Load>
        </>
    );
}

function Cards({
    deck: saved,
    refetch,
}: {
    deck: Deck;
    refetch: () => Promise<unknown>;
}) {
    const t = useTranslations('vocabulary');
    const { bottom } = useSafeAreaInsets();
    const refresh = useRefresh(refetch);
    const [direction, setDirection] = useState<Direction>('EN_VI');
    const deck = useStudied(saved, useAnswerQueue().pending);
    const { id, title, description, items } = deck;
    const known = items.filter(isKnown).length;
    const add = () =>
        router.push({ pathname: '/deck/[id]/card/new', params: { id } });
    return (
        <FlatList
            data={items}
            keyExtractor={(card) => card.id}
            refreshControl={refresh}
            contentContainerStyle={[
                styles.list,
                { paddingBottom: bottom + space(8) },
            ]}
            ListHeaderComponent={
                <View style={styles.head}>
                    <View style={styles.title}>
                        <Text variant="h2">{title}</Text>
                        {!!description && (
                            <Text color="mutedForeground">{description}</Text>
                        )}
                    </View>
                    {items.length > 0 && (
                        <>
                            <View style={styles.title}>
                                <Text variant="strong">
                                    {t('known', {
                                        known,
                                        count: items.length,
                                    })}
                                </Text>
                                <ProgressBar share={known / items.length} />
                            </View>
                            <Segments
                                label={t('direction.label')}
                                value={direction}
                                onChange={setDirection}
                                items={directions.map((value) => ({
                                    value,
                                    text: t(`direction.${value}`),
                                }))}
                            />
                            <Modes deck={deck} direction={direction} />
                            <View style={styles.cards}>
                                <Text variant="h3" style={styles.cardsTitle}>
                                    {t('deck.cards')}
                                </Text>
                                <Button
                                    variant="secondary"
                                    icon={Plus}
                                    onPress={add}
                                    testID="add-card"
                                >
                                    {t('deck.add')}
                                </Button>
                            </View>
                        </>
                    )}
                </View>
            }
            ListEmptyComponent={
                <Empty title={t('deck.emptyTitle')} text={t('deck.emptyText')}>
                    <Button icon={Plus} onPress={add} testID="add-card">
                        {t('deck.add')}
                    </Button>
                </Empty>
            }
            renderItem={({ item }) => (
                <CardRow
                    card={item}
                    direction={direction}
                    onPress={() =>
                        router.push({
                            pathname: '/deck/[id]/card/[card]',
                            params: { id, card: item.id },
                        })
                    }
                />
            )}
        />
    );
}

const styles = StyleSheet.create({
    edit: {
        width: touch,
        height: touch,
        alignItems: 'center',
        justifyContent: 'center',
    },
    list: { flexGrow: 1, gap: space(2), paddingHorizontal: space(5) },
    head: { gap: space(5), paddingBottom: space(2) },
    title: { gap: space(2) },
    cards: { flexDirection: 'row', alignItems: 'center', gap: space(3) },
    cardsTitle: { flex: 1 },
});
