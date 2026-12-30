import { Pressable, StyleSheet } from 'react-native';
import { colors, radius, touch } from '~/theme';
import type { LucideIcon } from './icons';

/** A round button that is only a picture, and says its name to a screen reader. */
export const IconButton = ({
    icon: Icon,
    label,
    onPress,
    disabled,
    main,
    testID,
}: {
    icon: LucideIcon;
    label: string;
    onPress: () => void;
    disabled?: boolean;
    /** The one that is pressed most. */
    main?: boolean;
    testID?: string;
}) => (
    <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled: !!disabled }}
        disabled={disabled}
        onPress={onPress}
        testID={testID}
        style={({ pressed }) => [
            styles.button,
            main && styles.main,
            pressed && styles.pressed,
            disabled && styles.disabled,
        ]}
    >
        <Icon
            size={main ? 28 : 22}
            color={main ? colors.primaryForeground : colors.foreground}
        />
    </Pressable>
);

const styles = StyleSheet.create({
    button: {
        width: touch,
        height: touch,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: radius.full,
        backgroundColor: colors.card,
        borderWidth: 1.5,
        borderColor: colors.input,
    },
    main: {
        width: 64,
        height: 64,
        borderWidth: 0,
        backgroundColor: colors.primary,
    },
    pressed: { opacity: 0.7 },
    disabled: { opacity: 0.4 },
});
