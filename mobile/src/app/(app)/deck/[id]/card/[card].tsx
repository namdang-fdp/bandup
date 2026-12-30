import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert } from 'react-native';
import { useTranslations } from 'use-intl';
import { Button } from '~/components/button';
import { Trash2 } from '~/components/icons';
import { Empty, Load } from '~/components/load';
import { toast } from '~/components/toast';
import {
    deleteCard,
    updateCard,
    type SaveCard,
} from '~/features/vocabulary/api';
import { CardForm } from '~/features/vocabulary/card-form';
import { useDeck, useDeckAction } from '~/features/vocabulary/hooks';
import { useErrorMessage } from '~/lib/api/use-error-message';

export default function EditCardPage() {
    const { id, card } = useLocalSearchParams<{ id: string; card: string }>();
    const t = useTranslations('vocabulary');
    const cancel = useTranslations('identity')('cancel');
    const message = useErrorMessage();
    const save = useDeckAction((body: SaveCard) => updateCard(id, card, body));
    const remove = useDeckAction(() => deleteCard(id, card));
    // Leaves only after the form knows that nothing is unsaved any more.
    const [done, setDone] = useState(false);
    useEffect(() => {
        if (done) router.back();
    }, [done]);
    const leave = (what: 'cardSaved' | 'cardDeleted') => {
        toast({
            title: t(`toast.${what}.title`),
            text: t(`toast.${what}.text`),
        });
        setDone(true);
    };
    return (
        <Load query={useDeck(id)}>
            {({ items }) => {
                const saved = items.find((item) => item.id === card);
                if (!saved)
                    return done ? null : (
                        <Empty face="wow" title={t('toast.cardDeleted.title')}>
                            <Button onPress={() => router.back()}>
                                {t('back')}
                            </Button>
                        </Empty>
                    );
                return (
                    <CardForm
                        card={saved}
                        busy={save.isPending || remove.isPending || done}
                        error={save.error}
                        onSave={(body) =>
                            save.mutate(body, {
                                onSuccess: () => leave('cardSaved'),
                            })
                        }
                    >
                        <Button
                            variant="danger"
                            icon={Trash2}
                            busy={remove.isPending}
                            onPress={() =>
                                Alert.alert(
                                    t('delete.cardTitle'),
                                    t('delete.cardText', { term: saved.term }),
                                    [
                                        { text: cancel, style: 'cancel' },
                                        {
                                            text: t('delete.confirm'),
                                            style: 'destructive',
                                            onPress: () =>
                                                remove.mutate(undefined, {
                                                    onSuccess: () =>
                                                        leave('cardDeleted'),
                                                    onError: (error) =>
                                                        toast({
                                                            title: message(
                                                                error,
                                                            ),
                                                            failed: true,
                                                        }),
                                                }),
                                        },
                                    ],
                                )
                            }
                        >
                            {t('deck.delete')}
                        </Button>
                    </CardForm>
                );
            }}
        </Load>
    );
}
