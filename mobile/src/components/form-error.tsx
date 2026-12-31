import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { colors, radius, space } from '~/theme';
import { Text } from './text';

/** Why something did not work. Nothing without a text. */
export function FormError({
    children,
    action,
}: {
    children?: string;
    action?: ReactNode;
}) {
    if (!children) return null;
    return (
        <View accessibilityRole="alert" style={styles.box}>
            <Text variant="strong" color="destructive">
                {children}
            </Text>
            {action}
        </View>
    );
}

const styles = StyleSheet.create({
    box: {
        padding: space(4),
        gap: space(1),
        borderRadius: radius.md,
        backgroundColor: colors.destructiveSoft,
    },
});
