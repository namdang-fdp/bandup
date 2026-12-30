import { StyleSheet, View } from 'react-native';
import { colors, radius, type Color } from '~/theme';

/** How much of something is done, from 0 to 1. Words next to it say the same. */
export const ProgressBar = ({
    share,
    color = 'primary',
    ground = 'secondary',
}: {
    share: number;
    color?: Color;
    ground?: Color;
}) => (
    <View
        importantForAccessibility="no-hide-descendants"
        style={[styles.bar, { backgroundColor: colors[ground] }]}
    >
        <View
            style={[
                styles.done,
                {
                    backgroundColor: colors[color],
                    width: `${Math.max(0, Math.min(share || 0, 1)) * 100}%`,
                },
            ]}
        />
    </View>
);

const styles = StyleSheet.create({
    bar: { height: 10, borderRadius: radius.full, overflow: 'hidden' },
    done: { height: '100%', borderRadius: radius.full },
});
