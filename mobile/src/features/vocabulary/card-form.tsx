import { useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { type TextInput } from 'react-native';
import { useTranslations } from 'use-intl';
import { Button } from '~/components/button';
import { FormError } from '~/components/form-error';
import { ChevronDown, ChevronUp } from '~/components/icons';
import { Screen } from '~/components/screen';
import { TextField } from '~/components/text-field';
import { useErrorMessage } from '~/lib/api/use-error-message';
import { useForm } from '~/lib/use-form';
import { useLeaveGuard } from '~/lib/use-leave-guard';
import type { SaveCard, VocabCard } from './api';
import { cardDetails, cardSchema, toCard, toForm } from './forms';

const multiline = new Set<string>([
    'exampleEn',
    'exampleVi',
    'collocations',
    'wordFamily',
    'synonyms',
    'antonyms',
    'sourceSentence',
]);

/** A word and its meaning, and the rest for whoever wants it. */
export function CardForm({
    card,
    onSave,
    busy,
    error,
    children,
}: {
    card?: VocabCard;
    /** Calls `saved` once the server has it: the form is then clean again, and empty for a new card. */
    onSave: (card: SaveCard, saved: () => void) => void;
    busy: boolean;
    error: unknown;
    children?: ReactNode;
}) {
    const t = useTranslations('vocabulary');
    const app = useTranslations('app.study');
    const message = useErrorMessage();
    const form = useForm(cardSchema, toForm(card));
    const { values, errors, set } = form;
    const [clean, setClean] = useState(values);
    const [open, setOpen] = useState(false);
    const first = useRef<ComponentRef<typeof TextInput>>(null);
    const second = useRef<ComponentRef<typeof TextInput>>(null);
    useLeaveGuard(
        !busy &&
            (Object.keys(values) as (keyof typeof values)[]).some(
                (name) => values[name] !== clean[name],
            ),
    );
    const wrong = (name: keyof typeof values) =>
        errors[name] && t(`errors.${errors[name] as 'required'}`);
    // Something is wrong in there, so it has to be seen.
    const shown = open || cardDetails.some((name) => errors[name]);
    return (
        <Screen edges={['bottom']}>
            <TextField
                ref={first}
                label={t('card.term')}
                value={values.term}
                onChangeText={(text) => set('term', text)}
                error={wrong('term')}
                autoFocus={!card}
                autoCapitalize="none"
                returnKeyType="next"
                submitBehavior="submit"
                onSubmitEditing={() => second.current?.focus()}
                testID="card-term"
            />
            <TextField
                ref={second}
                label={t('card.meaningVi')}
                value={values.meaningVi}
                onChangeText={(text) => set('meaningVi', text)}
                error={wrong('meaningVi')}
                multiline
                testID="card-meaning"
            />
            <Button
                variant="link"
                icon={shown ? ChevronUp : ChevronDown}
                onPress={() => setOpen(!shown)}
            >
                {app(shown ? 'fewerDetails' : 'details')}
            </Button>
            {shown &&
                cardDetails.map((name) => (
                    <TextField
                        key={name}
                        label={t(`card.${name}`)}
                        value={values[name]}
                        onChangeText={(text) => set(name, text)}
                        error={wrong(name)}
                        multiline={multiline.has(name)}
                    />
                ))}
            <FormError>{error ? message(error) : undefined}</FormError>
            <Button
                busy={busy}
                testID="save-card"
                onPress={() =>
                    form.submit((input) =>
                        onSave(toCard(input), () => {
                            const next = card ? values : toForm();
                            form.reset(next);
                            setClean(next);
                            if (!card) first.current?.focus();
                        }),
                    )()
                }
            >
                {t('add.save')}
            </Button>
            {children}
        </Screen>
    );
}
