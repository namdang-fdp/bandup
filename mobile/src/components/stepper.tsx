import { Pressable, StyleSheet, View } from 'react-native';
import { colors, radius, space, touch } from '~/theme';
import { Minus, Plus } from './icons';
import { Text } from './text';

/** One of many values in a row, a step up or down at a time. */
export function Stepper({
    label,
    values,
    value,
    onChange,
    testID,
}: {
    label: string;
    values: readonly string[];
    value: string;
    onChange: (value: string) => void;
    testID?: string;
}) {
    const place = values.indexOf(value);
    const step = (by: number) => {
        const next = values[place + by];
        if (next !== undefined) onChange(next);
    };
    const button = (by: number) => {
        const Icon = by < 0 ? Minus : Plus;
        const over = values[place + by] === undefined;
        return (
            <Pressable
                onPress={() => step(by)}
                disabled={over}
                testID={testID && `${testID}-${by < 0 ? 'down' : 'up'}`}
                style={({ pressed }) => [
                    styles.button,
                    (over || pressed) && styles.faded,
                ]}
            >
                <Icon size={22} color={colors.secondaryForeground} />
            </Pressable>
        );
    };
    return (
        // One thing for a screen reader, which changes it with its own gesture.
        <View
            accessible
            accessibilityRole="adjustable"
            accessibilityLabel={label}
            accessibilityValue={{ text: value }}
            accessibilityActions={[
                { name: 'increment' },
                { name: 'decrement' },
            ]}
            onAccessibilityAction={({ nativeEvent }) =>
                step(nativeEvent.actionName === 'increment' ? 1 : -1)
            }
            style={styles.row}
        >
            <Text variant="strong" style={styles.label}>
                {label}
            </Text>
            {button(-1)}
            <Text variant="h3" center style={styles.value}>
                {value}
            </Text>
            {button(1)}
        </View>
    );
}

const styles = StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center', gap: space(2) },
    label: { flex: 1 },
    value: { minWidth: 64 },
    button: {
        width: touch,
        height: touch,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: radius.full,
        backgroundColor: colors.secondary,
    },
    faded: { opacity: 0.45 },
});
