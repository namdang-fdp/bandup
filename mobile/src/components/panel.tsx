import { StyleSheet, View, type ViewProps } from 'react-native';
import { colors, radius, shadow, space } from '~/theme';

/** A white card on the paper. */
export const Panel = ({ style, ...props }: ViewProps) => (
    <View {...props} style={[styles.panel, style]} />
);

const styles = StyleSheet.create({
    panel: {
        gap: space(4),
        padding: space(5),
        borderRadius: radius.lg,
        backgroundColor: colors.card,
        ...shadow.card,
    },
});
