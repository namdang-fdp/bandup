import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslations } from 'use-intl';
import { Button } from '~/components/button';
import { FormError } from '~/components/form-error';
import { Sheet } from '~/components/sheet';
import { Text } from '~/components/text';
import { usePartName } from '~/lib/use-part-name';
import { colors, radius, space, touch } from '~/theme';
import type { Paper } from './api';
import {
    countOf,
    isAnswered,
    questionsOf,
    shortEssays,
    type Answer,
    type Item,
} from './questions';

/** Asks before the answers are final, and shows what is still open. A number leads to its question. */
export function SubmitSheet({
    open,
    onClose,
    paper: { sections },
    answers,
    error,
    busy,
    onSubmit,
    onQuestion,
}: {
    open: boolean;
    onClose: () => void;
    paper: Paper;
    answers: ReadonlyMap<string, Answer>;
    error?: string;
    busy: boolean;
    onSubmit: () => void;
    onQuestion: (id: string) => void;
}) {
    const t = useTranslations('practice.attempt');
    const partName = usePartName();
    const all = sections.flatMap(questionsOf);
    const missing = all.filter(({ id }) => !isAnswered(answers.get(id)));
    const flagged = all.filter(({ id }) => answers.get(id)?.markedForReview);
    const list = (title: string, items: Item[]) =>
        items.length > 0 && (
            <View style={styles.group}>
                <Text variant="strong">{title}</Text>
                <View style={styles.numbers}>
                    {items.map(({ id, label }) => (
                        <Pressable
                            key={id}
                            accessibilityRole="button"
                            accessibilityLabel={t('question', { label })}
                            onPress={() => onQuestion(id)}
                            style={styles.number}
                        >
                            <Text variant="label">{label}</Text>
                        </Pressable>
                    ))}
                </View>
            </View>
        );
    return (
        <Sheet open={open} onClose={onClose} title={t('sureTitle')}>
            {!missing.length && (
                <Text>{t('complete', { count: countOf(all) })}</Text>
            )}
            {list(t('missing', { count: countOf(missing) }), missing)}
            {shortEssays(sections, answers).map(
                ({ id, partCode, count, least }) => (
                    <Text key={id}>
                        {t('short', { part: partName(partCode), count, least })}
                    </Text>
                ),
            )}
            {list(t('flags', { count: flagged.length }), flagged)}
            <Text color="mutedForeground">{t('sureText')}</Text>
            <FormError>{error}</FormError>
            <Button onPress={onSubmit} busy={busy} testID="submit-now">
                {t('submit')}
            </Button>
            <Button variant="plain" onPress={onClose} testID="stay">
                {t('stay')}
            </Button>
        </Sheet>
    );
}

const styles = StyleSheet.create({
    group: { gap: space(2) },
    numbers: { flexDirection: 'row', flexWrap: 'wrap', gap: space(2) },
    number: {
        minWidth: touch,
        minHeight: touch,
        paddingHorizontal: space(2),
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: radius.md,
        borderWidth: 1.5,
        borderColor: colors.input,
        backgroundColor: colors.card,
    },
});
