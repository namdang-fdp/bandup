import { router, useLocalSearchParams } from 'expo-router';
import { FlatList, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslations } from 'use-intl';
import { Button } from '~/components/button';
import { FormError } from '~/components/form-error';
import { Plus } from '~/components/icons';
import { Load } from '~/components/load';
import { Text } from '~/components/text';
import { toast } from '~/components/toast';
import { copySharedDeck } from '~/features/vocabulary/api';
import { CardRow } from '~/features/vocabulary/card-row';
import { useDeckAction, useSharedDeck } from '~/features/vocabulary/hooks';
import { useErrorMessage } from '~/lib/api/use-error-message';
import { colors, space } from '~/theme';

/** A deck of the library, to look through and to take. */
export default function SharedDeckPage() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const t = useTranslations('vocabulary');
    const message = useErrorMessage();
    const { bottom } = useSafeAreaInsets();
    const copy = useDeckAction(() => copySharedDeck(id));
    return (
        <Load query={useSharedDeck(id)}>
            {({ title, description, items }) => (
                <View style={styles.page}>
                    <FlatList
                        data={items}
                        keyExtractor={(_, place) => String(place)}
                        contentContainerStyle={styles.list}
                        ListHeaderComponent={
                            <View style={styles.head}>
                                <Text variant="h2">{title}</Text>
                                {!!description && (
                                    <Text color="mutedForeground">
                                        {description}
                                    </Text>
                                )}
                                <Text variant="strong">
                                    {t('shared.count', { count: items.length })}
                                </Text>
                            </View>
                        }
                        renderItem={({ item }) => <CardRow card={item} />}
                    />
                    <View
                        style={[
                            styles.foot,
                            { paddingBottom: bottom + space(3) },
                        ]}
                    >
                        <FormError>
                            {copy.error ? message(copy.error) : undefined}
                        </FormError>
                        <Button
                            icon={Plus}
                            busy={copy.isPending}
                            testID="copy-deck"
                            onPress={() =>
                                copy.mutate(undefined, {
                                    onSuccess: (deck) => {
                                        toast({
                                            title: t('toast.deckCopied.title'),
                                            text: t('toast.deckCopied.text'),
                                        });
                                        router.replace({
                                            pathname: '/deck/[id]',
                                            params: { id: deck.id },
                                        });
                                    },
                                })
                            }
                        >
                            {t('shared.copy')}
                        </Button>
                    </View>
                </View>
            )}
        </Load>
    );
}

const styles = StyleSheet.create({
    page: { flex: 1 },
    list: { gap: space(2), padding: space(5), paddingTop: 0 },
    head: { gap: space(2), paddingBottom: space(3) },
    foot: {
        gap: space(3),
        paddingHorizontal: space(5),
        paddingTop: space(3),
        borderTopWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.background,
    },
});
