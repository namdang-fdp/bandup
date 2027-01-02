import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import type { LucideIcon } from '~/components/icons';
import { colors, radius, space, touch, type Color } from '~/theme';

/** What a state looks like: a ground, a colour for the text, and a sign for who sees no colours. */
export type Look = { ground: Color; text: Color; icon?: LucideIcon };

/** One word of a sentence. */
export const Tile = ({
    look,
    style,
    children,
}: {
    look: Look;
    style?: StyleProp<ViewStyle>;
    children: ReactNode;
}) => {
    const Icon = look.icon;
    return (
        <View
            style={[
                styles.tile,
                { backgroundColor: colors[look.ground] },
                style,
            ]}
        >
            {children}
            {Icon && (
                <View style={styles.sign}>
                    <Icon size={12} strokeWidth={3} color={colors[look.text]} />
                </View>
            )}
        </View>
    );
};

const styles = StyleSheet.create({
    tile: {
        minHeight: touch,
        minWidth: 40,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: space(2.5),
        paddingVertical: space(1),
        borderRadius: radius.md,
    },
    sign: {
        position: 'absolute',
        top: -6,
        right: -6,
        padding: 2,
        borderRadius: radius.full,
        backgroundColor: colors.card,
    },
});
