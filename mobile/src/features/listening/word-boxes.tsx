import { useEffect, useRef, type ComponentRef } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { useTranslations } from 'use-intl';
import {
    endsWord,
    endWord,
    nextBox,
    normalize,
    spread,
} from '../../../../frontend/src/features/practice/utils/words';
import { Check, Eye, X } from '~/components/icons';
import { Text } from '~/components/text';
import { colors, space, type } from '~/theme';
import type { SentenceResult } from './api';
import { Tile, type Look } from './tile';

export type WordStatus = SentenceResult['words'][number];

export const looks: Record<WordStatus, Look> = {
    CORRECT: { ground: 'successSoft', text: 'success', icon: Check },
    WRONG: { ground: 'destructiveSoft', text: 'destructive', icon: X },
    GIVEN: { ground: 'background', text: 'foreground' },
    REVEALED: { ground: 'warningSoft', text: 'warning', icon: Eye },
};
const open: Look = { ground: 'muted', text: 'foreground' };

/** One box per word. A space goes to the next, Backspace in an empty one to the one before. */
export function WordBoxes({
    words,
    typed,
    fixed,
    active,
    readOnly,
    onChange,
    onActive,
    onFinish,
}: {
    words: string[];
    typed: string[];
    /** The boxes that are filled in already. */
    fixed: Map<number, 'GIVEN' | 'REVEALED'>;
    /** The box being typed in, also while a button is pressed. */
    active: number;
    readOnly: boolean;
    onChange: (typed: string[]) => void;
    onActive: (index: number) => void;
    onFinish: () => void;
}) {
    const t = useTranslations('practice.dictation');
    const inputs = useRef<(ComponentRef<typeof TextInput> | null)[]>([]);
    const boxes = { words, typed, fixed: new Set(fixed.keys()) };

    const moved = useRef(false);
    useEffect(() => {
        // Not when the page opens: the keyboard would cover it.
        if (moved.current) inputs.current[active]?.focus();
        moved.current = true;
    }, [active]);

    function statusOf(i: number): WordStatus | undefined {
        const known = fixed.get(i);
        if (known) return known;
        if (!normalize(typed[i])) return undefined;
        if (normalize(typed[i]) === normalize(words[i])) return 'CORRECT';
        // Not judged before it is finished.
        return i === active ? undefined : 'WRONG';
    }
    function change(i: number, value: string) {
        if (!endsWord(value))
            return onChange(typed.with(i, value.slice(0, 100)));
        // One key more is a space. More at once was swiped, dictated or pasted.
        const next =
            value.length - typed[i].length <= 1
                ? endWord(boxes, i, value)
                : spread(boxes, i, value.trim());
        onChange(next.typed);
        onActive(next.at);
    }

    return (
        <View style={styles.boxes}>
            {words.map((word, i) => {
                const status = statusOf(i);
                const look = status ? looks[status] : open;
                if (fixed.has(i))
                    return (
                        <Tile key={i} look={look}>
                            <Text
                                variant="lead"
                                color={look.text}
                                accessibilityLabel={`${word}, ${t(fixed.get(i)!)}`}
                            >
                                {word}
                            </Text>
                        </Tile>
                    );
                const dots = '•'.repeat(normalize(word).length);
                return (
                    <Tile
                        key={i}
                        look={look}
                        style={i === active && styles.active}
                    >
                        <TextInput
                            ref={(input) => {
                                inputs.current[i] = input;
                            }}
                            testID={`word-${i + 1}`}
                            accessibilityLabel={[
                                t('box', {
                                    number: i + 1,
                                    total: words.length,
                                }),
                                status && t(status),
                            ]
                                .filter(Boolean)
                                .join(', ')}
                            placeholder={dots}
                            placeholderTextColor={colors.mutedForeground}
                            selectionColor={colors.ring}
                            // The keyboard must not correct what was heard.
                            autoCorrect={false}
                            autoCapitalize="none"
                            autoComplete="off"
                            spellCheck={false}
                            importantForAutofill="no"
                            returnKeyType="done"
                            submitBehavior="submit"
                            editable={!readOnly}
                            value={typed[i]}
                            onFocus={() => onActive(i)}
                            onChangeText={(value) => change(i, value)}
                            onSubmitEditing={onFinish}
                            onKeyPress={({ nativeEvent: { key } }) => {
                                if (key === 'Backspace' && !typed[i])
                                    onActive(nextBox(boxes, i, -1));
                            }}
                            style={[
                                styles.input,
                                { color: colors[look.text] },
                                status === 'WRONG' && styles.wrong,
                            ]}
                        />
                    </Tile>
                );
            })}
        </View>
    );
}

const styles = StyleSheet.create({
    boxes: { flexDirection: 'row', flexWrap: 'wrap', gap: space(2) },
    active: {
        backgroundColor: colors.card,
        outlineWidth: 2,
        outlineColor: colors.primary,
        outlineStyle: 'solid',
    },
    input: {
        ...type.lead,
        lineHeight: undefined,
        minWidth: 28,
        minHeight: 40,
        padding: 0,
        textAlign: 'center',
    },
    wrong: { textDecorationLine: 'line-through' },
});
