import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { colors, radius, space, touch } from '~/theme';
import { ChevronDown, ChevronUp } from './icons';
import { Text } from './text';

/** A box that opens to show more. */
export function Folded({
    label,
    children,
}: {
    label: string;
    children: ReactNode;
}) {
    const [open, setOpen] = useState(false);
    const Icon = open ? ChevronUp : ChevronDown;
    return (
        <View style={styles.box}>
            <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: open }}
                onPress={() => setOpen(!open)}
                style={styles.head}
            >
                <Text variant="label" style={styles.label}>
                    {label}
                </Text>
                <Icon size={20} color={colors.mutedForeground} />
            </Pressable>
            {open && <View style={styles.content}>{children}</View>}
        </View>
    );
}

const styles = StyleSheet.create({
    box: {
        borderRadius: radius.md,
        borderWidth: 1.5,
        borderColor: colors.input,
        backgroundColor: colors.card,
    },
    head: {
        flexDirection: 'row',
        alignItems: 'center',
        minHeight: touch,
        paddingHorizontal: space(4),
    },
    label: { flex: 1 },
    content: { padding: space(4), paddingTop: space(1) },
});
