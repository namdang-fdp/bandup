import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslations } from 'use-intl';
import { Button } from '~/components/button';
import { Chips } from '~/components/choices';
import { FormError } from '~/components/form-error';
import { Screen } from '~/components/screen';
import { Text } from '~/components/text';
import { TextField } from '~/components/text-field';
import { useErrorMessage } from '~/lib/api/use-error-message';
import { useForm } from '~/lib/use-form';
import { space } from '~/theme';
import type { SaveDeck } from './api';
import { deckSchema, toDeck } from './forms';
import { topics, type Topic } from './shelves';

/** Name, description and topic, for a new deck and for a change. */
export function DeckForm({
    initial = { title: '', description: '', topic: null },
    submit,
    onSave,
    busy,
    error,
    children,
}: {
    initial?: { title: string; description: string; topic: Topic | null };
    /** What the button says. */
    submit: string;
    onSave: (deck: SaveDeck) => void;
    busy: boolean;
    error: unknown;
    children?: ReactNode;
}) {
    const t = useTranslations('vocabulary');
    const topic = useTranslations('content.topic');
    const message = useErrorMessage();
    const form = useForm(deckSchema, initial);
    const { values, errors, set } = form;
    const wrong = (name: keyof typeof errors) =>
        errors[name] && t(`errors.${errors[name] as 'required'}`);
    return (
        <Screen edges={['bottom']}>
            <TextField
                label={t('deckForm.title')}
                placeholder={t('deckForm.titleExample')}
                value={values.title}
                onChangeText={(text) => set('title', text)}
                error={wrong('title')}
                testID="deck-title"
            />
            <TextField
                label={t('deckForm.description')}
                value={values.description}
                onChangeText={(text) => set('description', text)}
                error={wrong('description')}
                multiline
            />
            <View style={styles.topic}>
                <Text variant="strong">{t('deckForm.topic')}</Text>
                <Chips
                    label={t('deckForm.topic')}
                    value={values.topic}
                    onChange={(value) => set('topic', value)}
                    items={[
                        { value: null, text: t('deckForm.noTopic') },
                        ...topics.map((value) => ({
                            value,
                            text: topic(value),
                        })),
                    ]}
                />
            </View>
            <FormError>{error ? message(error) : undefined}</FormError>
            <Button
                onPress={form.submit((deck) => onSave(toDeck(deck)))}
                busy={busy}
                testID="save-deck"
            >
                {submit}
            </Button>
            {children}
        </Screen>
    );
}

const styles = StyleSheet.create({ topic: { gap: space(2) } });
