import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { colors, radius, shadow, space, touch } from '~/theme';
import { ChevronRight } from './icons';
import { Text } from './text';

/** A line that opens something: a picture, what it is, and a word about it. */
export function Row({
    picture,
    title,
    text,
    aside,
    onPress,
    testID,
}: {
    picture?: ReactNode;
    title: string;
    text?: string;
    /** Before the arrow. */
    aside?: ReactNode;
    onPress: () => void;
    testID?: string;
}) {
    return (
        <Pressable
            accessibilityRole="button"
            onPress={onPress}
            testID={testID}
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
        >
            {picture}
            <View style={styles.words}>
                <Text variant="strong">{title}</Text>
                {!!text && (
                    <Text variant="caption" color="mutedForeground">
                        {text}
                    </Text>
                )}
            </View>
            {aside}
            <ChevronRight size={20} color={colors.mutedForeground} />
        </Pressable>
    );
}

const styles = StyleSheet.create({
    row: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: space(3),
        minHeight: touch + 16,
        paddingHorizontal: space(4),
        paddingVertical: space(3),
        borderRadius: radius.lg,
        backgroundColor: colors.card,
        ...shadow.card,
    },
    pressed: { backgroundColor: colors.accent },
    words: { flex: 1, gap: 2 },
});
