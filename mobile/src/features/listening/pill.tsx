import { StyleSheet, View } from 'react-native';
import { goodScore } from '../../../../frontend/src/features/practice/utils/speech';
import { Text } from '~/components/text';
import { colors, radius, space, type Color } from '~/theme';

/** A short fact in a round box. With a score it is green or yellow. */
export function Pill({
    score,
    children,
}: {
    score?: number;
    children: string;
}) {
    const [ground, text]: [Color, Color] =
        score === undefined
            ? ['muted', 'foreground']
            : score >= goodScore
              ? ['successSoft', 'success']
              : ['warningSoft', 'warning'];
    return (
        // Android gives a text with space inside of it the wrong height.
        <View style={[styles.pill, { backgroundColor: colors[ground] }]}>
            <Text variant="caption" color={text}>
                {children}
            </Text>
        </View>
    );
}

const styles = StyleSheet.create({
    pill: {
        paddingHorizontal: space(3),
        paddingVertical: space(1),
        borderRadius: radius.md,
    },
});
