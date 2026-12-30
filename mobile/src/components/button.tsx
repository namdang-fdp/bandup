import type { LucideIcon } from '~/components/icons';
import {
    ActivityIndicator,
    Pressable,
    StyleSheet,
    View,
    type StyleProp,
    type ViewStyle,
} from 'react-native';
import { colors, radius, space, touch, type Color } from '~/theme';
import { Text } from './text';

const variants = {
    primary: { ground: 'primary', text: 'primaryForeground' },
    secondary: { ground: 'secondary', text: 'secondaryForeground' },
    plain: { ground: 'card', text: 'foreground' },
    link: { ground: null, text: 'brandText' },
    danger: { ground: 'destructiveSoft', text: 'destructive' },
} satisfies Record<string, { ground: Color | null; text: Color }>;

export type ButtonProps = {
    children: string;
    onPress: () => void;
    variant?: keyof typeof variants;
    icon?: LucideIcon;
    disabled?: boolean;
    /** Shows that it works on it, and takes no second press. */
    busy?: boolean;
    testID?: string;
    style?: StyleProp<ViewStyle>;
};

export function Button({
    children,
    onPress,
    variant = 'primary',
    icon: Icon,
    disabled,
    busy,
    testID,
    style,
}: ButtonProps) {
    const { ground, text } = variants[variant];
    const color = colors[text];
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityState={{
                disabled: !!disabled || !!busy,
                busy: !!busy,
            }}
            disabled={disabled || busy}
            onPress={onPress}
            testID={testID}
            style={({ pressed }) => [
                styles.button,
                ground && { backgroundColor: colors[ground] },
                variant === 'primary' &&
                    (pressed ? styles.pressed : styles.pop),
                variant === 'plain' && styles.plain,
                variant !== 'primary' && pressed && styles.faded,
                disabled && !busy && styles.disabled,
                style,
            ]}
        >
            {busy ? (
                <ActivityIndicator color={color} />
            ) : (
                Icon && <Icon size={20} color={color} />
            )}
            <View style={styles.label}>
                <Text variant="label" color={text} center>
                    {children}
                </Text>
            </View>
        </Pressable>
    );
}

const styles = StyleSheet.create({
    button: {
        minHeight: touch,
        paddingHorizontal: space(5),
        paddingVertical: space(3),
        borderRadius: radius.full,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: space(2),
    },
    label: { flexShrink: 1 },
    /** The cartoon drop of the design system, which goes down like a key. */
    pop: { boxShadow: `0 4px 0 0 ${colors.brandDeep}`, marginBottom: 4 },
    pressed: {
        boxShadow: `0 2px 0 0 ${colors.brandDeep}`,
        marginBottom: 4,
        transform: [{ translateY: 2 }],
    },
    plain: { borderWidth: 1.5, borderColor: colors.input },
    faded: { opacity: 0.7 },
    disabled: { opacity: 0.5 },
});
