import { router } from 'expo-router';
import { useTranslations } from 'use-intl';
import { createDeck } from '~/features/vocabulary/api';
import { DeckForm } from '~/features/vocabulary/deck-form';
import { useDeckAction } from '~/features/vocabulary/hooks';
import { decksKey } from '~/features/vocabulary/keys';

export default function NewDeckPage() {
    const t = useTranslations('vocabulary.deckForm');
    const create = useDeckAction(createDeck, decksKey);
    return (
        <DeckForm
            submit={t('create')}
            busy={create.isPending}
            error={create.error}
            onSave={(deck) =>
                create.mutate(deck, {
                    onSuccess: ({ id }) =>
                        router.replace({
                            pathname: '/deck/[id]',
                            params: { id },
                        }),
                })
            }
        />
    );
}
