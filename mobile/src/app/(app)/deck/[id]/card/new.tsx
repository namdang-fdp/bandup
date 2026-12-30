import { useLocalSearchParams } from 'expo-router';
import { useTranslations } from 'use-intl';
import { toast } from '~/components/toast';
import { addCards, type SaveCard } from '~/features/vocabulary/api';
import { CardForm } from '~/features/vocabulary/card-form';
import { useDeckAction } from '~/features/vocabulary/hooks';

/** One card after the other, until the learner goes back. */
export default function NewCardPage() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const t = useTranslations('vocabulary.toast.cardsAdded');
    const add = useDeckAction((card: SaveCard) => addCards(id, [card]));
    return (
        <CardForm
            busy={add.isPending}
            error={add.error}
            onSave={(card, saved) =>
                add.mutate(card, {
                    onSuccess: () => {
                        toast({ title: t('title'), text: card.term });
                        saved();
                    },
                })
            }
        />
    );
}
