import { Eye, EyeOff } from '~/components/icons';
import { useState, type ComponentRef, type ReactNode, type Ref } from 'react';
import {
    Pressable,
    StyleSheet,
    TextInput,
    View,
    type TextInputProps,
} from 'react-native';
import { useTranslations } from 'use-intl';
import { colors, radius, space, touch, type } from '~/theme';
import { Text } from './text';

/** A labelled box to type in, with what is wrong below it. */
export function TextField({
    label,
    error,
    aside,
    password,
    style,
    ...props
}: TextInputProps & {
    label: string;
    error?: string;
    /** Beside the label. */
    aside?: ReactNode;
    /** Hides what is typed, with a button to show it. */
    password?: boolean;
    ref?: Ref<ComponentRef<typeof TextInput>>;
}) {
    const t = useTranslations('identity');
    const [focused, setFocused] = useState(false);
    const [shown, setShown] = useState(false);
    const Icon = shown ? EyeOff : Eye;
    return (
        <View style={styles.field}>
            <View style={styles.head}>
                <Text variant="strong" style={styles.label}>
                    {label}
                </Text>
                {aside}
            </View>
            <View
                style={[
                    styles.box,
                    focused && styles.focused,
                    !!error && styles.wrong,
                ]}
            >
                <TextInput
                    accessibilityLabel={label}
                    accessibilityHint={error}
                    placeholderTextColor={colors.mutedForeground}
                    selectionColor={colors.ring}
                    secureTextEntry={password && !shown}
                    {...(password && {
                        autoCapitalize: 'none',
                        autoCorrect: false,
                    })}
                    {...props}
                    onFocus={(event) => {
                        setFocused(true);
                        props.onFocus?.(event);
                    }}
                    onBlur={(event) => {
                        setFocused(false);
                        props.onBlur?.(event);
                    }}
                    style={[styles.input, style]}
                />
                {password && (
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={
                            shown ? t('hidePassword') : t('showPassword')
                        }
                        onPress={() => setShown(!shown)}
                        style={styles.eye}
                    >
                        <Icon size={20} color={colors.mutedForeground} />
                    </Pressable>
                )}
            </View>
            {!!error && (
                <Text
                    variant="caption"
                    color="destructive"
                    accessibilityLiveRegion="polite"
                >
                    {error}
                </Text>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    field: { gap: space(1.5) },
    head: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: space(3),
    },
    label: { flexShrink: 1 },
    box: {
        flexDirection: 'row',
        minHeight: touch + 4,
        borderRadius: radius.md,
        borderWidth: 1.5,
        borderColor: colors.input,
        backgroundColor: colors.card,
    },
    focused: { borderColor: colors.primary },
    wrong: { borderColor: colors.destructive },
    input: {
        ...type.body,
        // A fixed line height cuts Vietnamese marks off in an input.
        lineHeight: undefined,
        flex: 1,
        paddingHorizontal: space(4),
        paddingVertical: space(3),
        color: colors.foreground,
    },
    eye: { width: touch, alignItems: 'center', justifyContent: 'center' },
});
