import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslations } from 'use-intl';
import { Button } from '~/components/button';
import { Chips, Segments } from '~/components/choices';
import { Plus } from '~/components/icons';
import { Empty, Load } from '~/components/load';
import { Text } from '~/components/text';
import type { DeckSummary, SharedDeckSummary } from '~/features/vocabulary/api';
import { DeckRow } from '~/features/vocabulary/deck-row';
import { useDecks, useSharedDecks } from '~/features/vocabulary/hooks';
import { topicsOf, withOwn, type Topic } from '~/features/vocabulary/shelves';
import { together } from '~/lib/together';
import { useRefresh } from '~/lib/use-refresh';
import { space } from '~/theme';

type Shelf = 'mine' | 'shared';

/** My decks and those that everybody can take. */
export default function DecksPage() {
    const t = useTranslations();
    const { shelf = 'mine' } = useLocalSearchParams<{ shelf?: Shelf }>();
    const { top } = useSafeAreaInsets();
    const [mine, shared] = [useDecks(), useSharedDecks()];
    const show = (shelf: Shelf) => router.setParams({ shelf });
    return (
        <View style={[styles.page, { paddingTop: top + space(4) }]}>
            <View style={styles.head}>
                <Text variant="h2" style={styles.title}>
                    {t('vocabulary.title')}
                </Text>
                <Button
                    variant="secondary"
                    icon={Plus}
                    onPress={() => router.push('/deck/new')}
                    testID="new-deck"
                >
                    {t('vocabulary.list.create')}
                </Button>
            </View>
            <View style={styles.side}>
                <Segments
                    label={t('app.decks.which')}
                    value={shelf}
                    onChange={show}
                    items={[
                        {
                            value: 'mine',
                            text: t('vocabulary.discover.mine'),
                        },
                        {
                            value: 'shared',
                            text: t('vocabulary.discover.tab'),
                        },
                    ]}
                />
            </View>
            {shelf === 'mine' ? (
                <Load key="mine" query={mine}>
                    {({ data }) => (
                        <Decks
                            decks={data}
                            refetch={mine.refetch}
                            empty={
                                <Empty
                                    title={t('vocabulary.list.emptyTitle')}
                                    text={t('app.decks.emptyText')}
                                >
                                    <Button onPress={() => show('shared')}>
                                        {t('app.decks.explore')}
                                    </Button>
                                </Empty>
                            }
                        />
                    )}
                </Load>
            ) : (
                <Load key="shared" query={together(shared, mine)}>
                    {([{ data }, { data: own }]) => (
                        <Decks
                            decks={withOwn(data, own)}
                            refetch={shared.refetch}
                            empty={
                                <Empty title={t('vocabulary.shared.empty')} />
                            }
                        />
                    )}
                </Load>
            )}
        </View>
    );
}

function Decks({
    decks,
    empty,
    refetch,
}: {
    decks: (DeckSummary | SharedDeckSummary)[];
    empty: React.ReactElement;
    refetch: () => Promise<unknown>;
}) {
    const t = useTranslations();
    const [picked, pick] = useState<Topic | null>(null);
    const topics = topicsOf(decks);
    // The last deck of the topic may be gone.
    const topic = picked && topics.includes(picked) ? picked : null;
    const refresh = useRefresh(refetch);
    return (
        <FlatList
            data={topic ? decks.filter((deck) => deck.topic === topic) : decks}
            keyExtractor={({ id }) => id}
            refreshControl={refresh}
            contentContainerStyle={styles.list}
            ListEmptyComponent={empty}
            ListHeaderComponent={
                topics.length > 1 ? (
                    <Chips
                        label={t('vocabulary.discover.topics')}
                        value={topic}
                        onChange={pick}
                        items={[
                            { value: null, text: t('app.decks.allTopics') },
                            ...topics.map((value) => ({
                                value,
                                text: t(`content.topic.${value}`),
                            })),
                        ]}
                    />
                ) : undefined
            }
            renderItem={({ item }) => (
                <DeckRow
                    deck={item}
                    onPress={() => {
                        const saved =
                            'savedDeckId' in item ? item.savedDeckId : item.id;
                        router.push(
                            saved
                                ? {
                                      pathname: '/deck/[id]',
                                      params: { id: saved },
                                  }
                                : {
                                      pathname: '/shared/[id]',
                                      params: { id: item.id },
                                  },
                        );
                    }}
                />
            )}
        />
    );
}

const styles = StyleSheet.create({
    page: { flex: 1, gap: space(4) },
    head: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: space(3),
        paddingHorizontal: space(5),
    },
    title: { flex: 1 },
    side: { paddingHorizontal: space(5) },
    list: {
        flexGrow: 1,
        gap: space(3),
        paddingHorizontal: space(5),
        paddingBottom: space(8),
    },
});
