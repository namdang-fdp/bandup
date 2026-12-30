import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { colors, radius, space, touch } from '~/theme';
import { Text } from './text';

type Item<T> = { value: T; text: string; hint?: string };
type Props<T> = {
    /** Read out before the choices. */
    label: string;
    value: T;
    onChange: (value: T) => void;
    items: Item<T>[];
};

/** Pills in a row that slides sideways when they do not fit. */
export const Chips = <T extends string | null>({
    label,
    value,
    onChange,
    items,
}: Props<T>) => (
    <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        accessibilityRole="radiogroup"
        accessibilityLabel={label}
        style={styles.slider}
        contentContainerStyle={styles.chips}
    >
        {items.map((item) => {
            const checked = item.value === value;
            return (
                <Pressable
                    key={item.value}
                    accessibilityRole="radio"
                    accessibilityState={{ checked }}
                    onPress={() => onChange(item.value)}
                    style={[styles.chip, checked && styles.chosenChip]}
                >
                    <Text
                        variant="label"
                        color={checked ? 'primaryForeground' : 'foreground'}
                    >
                        {item.text}
                    </Text>
                </Pressable>
            );
        })}
    </ScrollView>
);

/** Two or three choices side by side, one of them on. */
export const Segments = <T extends string>({
    label,
    value,
    onChange,
    items,
}: Props<T>) => (
    <View
        accessibilityRole="radiogroup"
        accessibilityLabel={label}
        style={styles.segments}
    >
        {items.map((item) => {
            const checked = item.value === value;
            return (
                <Pressable
                    key={item.value}
                    accessibilityRole="radio"
                    accessibilityState={{ checked }}
                    onPress={() => onChange(item.value)}
                    style={[styles.segment, checked && styles.chosenSegment]}
                    testID={`segment-${item.value}`}
                >
                    <Text
                        variant="label"
                        center
                        color={checked ? 'brandText' : 'mutedForeground'}
                    >
                        {item.text}
                    </Text>
                </Pressable>
            );
        })}
    </View>
);

/** Larger choices one below the other, with room for a second line. */
export const Options = <T extends string | number>({
    label,
    value,
    onChange,
    items,
}: Props<T>) => (
    <View
        accessibilityRole="radiogroup"
        accessibilityLabel={label}
        style={styles.options}
    >
        {items.map((item) => {
            const checked = item.value === value;
            return (
                <Pressable
                    key={item.value}
                    accessibilityRole="radio"
                    accessibilityState={{ checked }}
                    onPress={() => onChange(item.value)}
                    style={[styles.option, checked && styles.chosenOption]}
                >
                    <View style={[styles.dot, checked && styles.chosenDot]} />
                    <View style={styles.words}>
                        <Text variant="strong">{item.text}</Text>
                        {!!item.hint && (
                            <Text variant="caption" color="mutedForeground">
                                {item.hint}
                            </Text>
                        )}
                    </View>
                </Pressable>
            );
        })}
    </View>
);

const styles = StyleSheet.create({
    // The pills run to the edge of the screen, which the page keeps clear.
    slider: { flexGrow: 0, marginHorizontal: -space(5) },
    chips: { gap: space(2), paddingHorizontal: space(5) },
    chip: {
        minHeight: touch,
        justifyContent: 'center',
        paddingHorizontal: space(4),
        paddingVertical: space(2),
        borderRadius: radius.full,
        borderWidth: 1.5,
        borderColor: colors.input,
        backgroundColor: colors.card,
    },
    chosenChip: {
        backgroundColor: colors.primary,
        borderColor: colors.primary,
    },
    segments: {
        flexDirection: 'row',
        padding: space(1),
        borderRadius: radius.lg,
        backgroundColor: colors.secondary,
    },
    segment: {
        flex: 1,
        minHeight: touch,
        justifyContent: 'center',
        paddingHorizontal: space(2),
        paddingVertical: space(2),
        borderRadius: radius.lg - space(1),
    },
    chosenSegment: { backgroundColor: colors.card },
    options: { gap: space(2.5) },
    option: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: space(3),
        minHeight: touch + 8,
        paddingHorizontal: space(4),
        paddingVertical: space(3),
        borderRadius: radius.md,
        borderWidth: 1.5,
        borderColor: colors.input,
        backgroundColor: colors.card,
    },
    chosenOption: {
        borderColor: colors.primary,
        backgroundColor: colors.brandSoft,
    },
    dot: {
        width: 20,
        height: 20,
        borderRadius: radius.full,
        borderWidth: 2,
        borderColor: colors.mutedForeground,
    },
    chosenDot: { borderWidth: 6, borderColor: colors.primary },
    words: { flex: 1 },
});
