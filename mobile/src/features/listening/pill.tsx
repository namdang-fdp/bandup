import { StyleSheet } from 'react-native';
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
        <Text
            variant="caption"
            color={text}
            style={[styles.pill, { backgroundColor: colors[ground] }]}
        >
            {children}
        </Text>
    );
}

const styles = StyleSheet.create({
    pill: {
        paddingHorizontal: space(3),
        paddingVertical: space(1),
        borderRadius: radius.md,
        overflow: 'hidden',
    },
});
