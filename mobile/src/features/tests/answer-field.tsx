import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useTranslations } from 'use-intl';
import {
    choicesOf,
    fixedKeys,
    minWords,
    optionsOf,
    shapeOf,
} from '../../../../frontend/src/lib/exam/exam-structure';
import { Button } from '~/components/button';
import { Check, Square, SquareCheck } from '~/components/icons';
import { Text } from '~/components/text';
import { colors, radius, space, touch, type } from '~/theme';
import { Markdown } from './markdown';
import { countWords, type Answer, type Item } from './questions';

type Change = (patch: Partial<Answer>) => void;
type Option = { key: string; text: string };

const named = ({ key, text }: { key: string; text: string | null }) => ({
    key,
    text: text ?? '',
});
/** The options a question is answered with: its own, else those of its group. */
export const optionsFor = ({ group, question }: Item): Option[] =>
    choicesOf(
        group.questionType,
        question.options.map(named),
        group.options.map(named),
    );

/** The place to answer one question. An essay has a page of its own, see EssayField. */
export function AnswerField({
    item,
    value,
    onChange,
}: {
    item: Item;
    value?: Answer;
    onChange: Change;
}) {
    const t = useTranslations('practice.attempt');
    const { questionType: type } = item.group;
    const { choices = [], text = '' } = value ?? {};
    const options = optionsFor(item);
    const label = t('question', { label: item.label });

    if (shapeOf(type) === 'TEXT' && !options.length)
        return (
            <TextInput
                // Not controlled: what the server sends back must not move the cursor.
                defaultValue={text}
                onChangeText={(text) => onChange({ text })}
                accessibilityLabel={label}
                maxLength={1000}
                autoComplete="off"
                autoCapitalize="none"
                autoCorrect={false}
                spellCheck={false}
                importantForAutofill="no"
                selectionColor={colors.ring}
                testID={`answer-${item.label}`}
                style={styles.input}
            />
        );

    const pick = (key: string) =>
        onChange({ choices: choices.includes(key) ? [] : [key] });

    if (shapeOf(type) === 'TEXT' || optionsOf(type) === 'group')
        return (
            <Letters
                label={label}
                item={item}
                options={options}
                chosen={choices[0]}
                onPick={pick}
            />
        );

    if (shapeOf(type) === 'ONE')
        return (
            <View
                accessibilityRole="radiogroup"
                accessibilityLabel={label}
                style={styles.options}
            >
                {options.map((option) => (
                    <Choice
                        key={option.key}
                        option={option}
                        fixed={fixedKeys(type).length > 0}
                        checked={choices.includes(option.key)}
                        onPress={() => pick(option.key)}
                        testID={`answer-${item.label}-${option.key}`}
                    />
                ))}
                {choices.length > 0 && (
                    <Button
                        variant="link"
                        onPress={() => onChange({ choices: [] })}
                        style={styles.clear}
                    >
                        {t('clear')}
                    </Button>
                )}
            </View>
        );

    // Picking too many earns nothing, so it is not possible.
    const most = item.question.points;
    const enough = choices.length >= most;
    return (
        <View style={styles.options}>
            <Text
                variant="caption"
                color="mutedForeground"
                accessibilityLiveRegion="polite"
            >
                {t(enough ? 'enough' : 'pick', { count: most })}
            </Text>
            {options.map((option) => {
                const checked = choices.includes(option.key);
                return (
                    <Choice
                        key={option.key}
                        many
                        option={option}
                        checked={checked}
                        disabled={enough && !checked}
                        onPress={() =>
                            onChange({
                                choices: checked
                                    ? choices.filter(
                                          (key) => key !== option.key,
                                      )
                                    : [...choices, option.key],
                            })
                        }
                        testID={`answer-${item.label}-${option.key}`}
                    />
                );
            })}
        </View>
    );
}

function Choice({
    option: { key, text },
    fixed,
    many,
    checked,
    disabled,
    onPress,
    testID,
}: {
    option: Option;
    /** Its key is a word of its own: true, false, not given. */
    fixed?: boolean;
    many?: boolean;
    checked: boolean;
    disabled?: boolean;
    onPress: () => void;
    testID: string;
}) {
    const content = useTranslations('content.answer');
    const Box = checked ? SquareCheck : Square;
    return (
        <Pressable
            accessibilityRole={many ? 'checkbox' : 'radio'}
            accessibilityState={{ checked, disabled: !!disabled }}
            disabled={disabled}
            onPress={onPress}
            testID={testID}
            style={[
                styles.option,
                checked && styles.chosen,
                disabled && styles.disabled,
            ]}
        >
            {many ? (
                <Box
                    size={24}
                    color={checked ? colors.primary : colors.mutedForeground}
                />
            ) : (
                <View style={[styles.dot, checked && styles.chosenDot]} />
            )}
            {fixed ? (
                <Text variant="strong" style={styles.words}>
                    {content(key as 'TRUE')}
                </Text>
            ) : (
                <>
                    <Text variant="strong">{key}</Text>
                    <View style={styles.words}>
                        {!!text && <Markdown>{text}</Markdown>}
                    </View>
                </>
            )}
        </Pressable>
    );
}

/** The letters of a list that the questions of a group share. The list itself stands above them. */
function Letters({
    label,
    item,
    options,
    chosen,
    onPick,
}: {
    label: string;
    item: Item;
    options: Option[];
    chosen?: string;
    onPick: (key: string) => void;
}) {
    return (
        <View
            accessibilityRole="radiogroup"
            accessibilityLabel={label}
            style={styles.letters}
        >
            {options.map(({ key, text }) => {
                const checked = key === chosen;
                return (
                    <Pressable
                        key={key}
                        accessibilityRole="radio"
                        accessibilityState={{ checked }}
                        accessibilityLabel={text ? `${key}. ${text}` : key}
                        onPress={() => onPick(key)}
                        testID={`answer-${item.label}-${key}`}
                        style={[styles.letter, checked && styles.chosenLetter]}
                    >
                        <Text
                            variant="label"
                            color={checked ? 'primaryForeground' : 'foreground'}
                        >
                            {key}
                        </Text>
                    </Pressable>
                );
            })}
        </View>
    );
}

/** What the server takes. */
const maxText = 20_000;

/** A letter or an essay, which fills what the keyboard leaves of the screen. */
export function EssayField({
    item,
    value,
    onChange,
}: {
    item: Item;
    value?: Answer;
    onChange: Change;
}) {
    const t = useTranslations('practice.attempt');
    const text = value?.text ?? '';
    const count = countWords(text);
    const least = minWords(item.group.questionType);
    const enough = least !== null && count >= least;
    return (
        <View style={styles.essay}>
            <TextInput
                multiline
                defaultValue={text}
                onChangeText={(text) => onChange({ text })}
                accessibilityLabel={t('write')}
                placeholder={t('write')}
                placeholderTextColor={colors.mutedForeground}
                selectionColor={colors.ring}
                maxLength={maxText}
                // The exam does not correct spelling either.
                autoCorrect={false}
                spellCheck={false}
                autoComplete="off"
                importantForAutofill="no"
                textAlignVertical="top"
                testID="essay"
                style={[styles.input, styles.essayInput]}
            />
            <View style={styles.count}>
                <Text
                    variant="strong"
                    color={enough ? 'success' : 'foreground'}
                >
                    {least === null
                        ? t('words', { count })
                        : t('wordsOf', { count, least })}
                </Text>
                {enough && <Check size={18} color={colors.success} />}
                {text.length >= maxText && (
                    <Text
                        variant="caption"
                        color="destructive"
                        accessibilityLiveRegion="polite"
                    >
                        {t('full')}
                    </Text>
                )}
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    input: {
        ...type.body,
        // A fixed line height cuts marks off in an input.
        lineHeight: undefined,
        minHeight: touch + 4,
        paddingHorizontal: space(4),
        paddingVertical: space(3),
        borderRadius: radius.md,
        borderWidth: 1.5,
        borderColor: colors.input,
        backgroundColor: colors.card,
        color: colors.foreground,
    },
    options: { gap: space(2.5) },
    option: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: space(3),
        minHeight: touch + 4,
        paddingHorizontal: space(4),
        paddingVertical: space(3),
        borderRadius: radius.md,
        borderWidth: 1.5,
        borderColor: colors.input,
        backgroundColor: colors.card,
    },
    chosen: { borderColor: colors.primary, backgroundColor: colors.brandSoft },
    disabled: { opacity: 0.5 },
    dot: {
        width: 20,
        height: 20,
        borderRadius: radius.full,
        borderWidth: 2,
        borderColor: colors.mutedForeground,
    },
    chosenDot: { borderWidth: 6, borderColor: colors.primary },
    words: { flex: 1 },
    clear: { alignSelf: 'flex-start' },
    letters: { flexDirection: 'row', flexWrap: 'wrap', gap: space(2) },
    letter: {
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
    chosenLetter: {
        backgroundColor: colors.primary,
        borderColor: colors.primary,
    },
    essay: { flex: 1, gap: space(2) },
    essayInput: { flex: 1, lineHeight: 24 },
    count: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: space(2),
    },
});
