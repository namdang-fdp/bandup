import { router, useLocalSearchParams } from 'expo-router';
import { Alert } from 'react-native';
import { useTranslations } from 'use-intl';
import { Button } from '~/components/button';
import { Trash2 } from '~/components/icons';
import { Load } from '~/components/load';
import { toast } from '~/components/toast';
import {
    deleteDeck,
    updateDeck,
    type SaveDeck,
} from '~/features/vocabulary/api';
import { DeckForm } from '~/features/vocabulary/deck-form';
import { useDeck, useDeckAction } from '~/features/vocabulary/hooks';
import { decksKey } from '~/features/vocabulary/keys';
import { useAnswerQueue } from '~/features/vocabulary/queue-provider';
import { useErrorMessage } from '~/lib/api/use-error-message';

export default function EditDeckPage() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const t = useTranslations('vocabulary');
    const cancel = useTranslations('identity')('cancel');
    const message = useErrorMessage();
    const { drop } = useAnswerQueue();
    const save = useDeckAction((deck: SaveDeck) => updateDeck(id, deck));
    // Only the shelves are read again: the deck itself is gone.
    const remove = useDeckAction(() => deleteDeck(id), decksKey);
    const erase = () =>
        remove.mutate(undefined, {
            onSuccess: () => {
                drop(id);
                toast({
                    title: t('toast.deckDeleted.title'),
                    text: t('toast.deckDeleted.text'),
                });
                router.dismissTo('/decks');
            },
            onError: (error) => toast({ title: message(error), failed: true }),
        });
    return (
        <Load query={useDeck(id)}>
            {({ title, description, topic, items }) => (
                <DeckForm
                    initial={{ title, description: description ?? '', topic }}
                    submit={t('deckForm.save')}
                    busy={save.isPending}
                    error={save.error}
                    onSave={(deck) =>
                        save.mutate(deck, {
                            onSuccess: () => {
                                toast({
                                    title: t('toast.deckSaved.title'),
                                    text: t('toast.deckSaved.text'),
                                });
                                router.back();
                            },
                        })
                    }
                >
                    <Button
                        variant="danger"
                        icon={Trash2}
                        busy={remove.isPending}
                        testID="delete-deck"
                        onPress={() =>
                            Alert.alert(
                                t('delete.deckTitle'),
                                t('delete.deckText', {
                                    title,
                                    count: items.length,
                                }),
                                [
                                    { text: cancel, style: 'cancel' },
                                    {
                                        text: t('delete.confirm'),
                                        style: 'destructive',
                                        onPress: erase,
                                    },
                                ],
                            )
                        }
                    >
                        {t('list.delete')}
                    </Button>
                </DeckForm>
            )}
        </Load>
    );
}
