import { useEffect, useEffectEvent } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslations } from 'use-intl';
import { Timer } from '~/components/icons';
import { Text } from '~/components/text';
import { toast } from '~/components/toast';
import { digits } from '~/lib/server-clock';
import { useCountdown } from '~/lib/use-countdown';
import { colors, radius, space } from '~/theme';

/** When there is reason to look up. */
const warnings = [300, 60];

/** The time that is left, on the clock of the server. */
export function Countdown({ deadlineAt }: { deadlineAt: string }) {
    const t = useTranslations('practice.attempt');
    const left = useCountdown(deadlineAt) ?? 0;
    // The last warning that is due. It changes only when the next one comes.
    const due = warnings.filter((seconds) => left <= seconds).at(-1);
    const warn = useEffectEvent((seconds: number) => {
        // Whoever opens the test long after that moment sees the time anyway.
        if (left > seconds - 5)
            toast({ title: t('minutesLeft', { minutes: seconds / 60 }) });
    });
    useEffect(() => {
        if (due) warn(due);
    }, [due]);
    const hurry = due !== undefined;
    return (
        <View
            accessible
            accessibilityRole="timer"
            accessibilityLabel={t('timeLeft')}
            accessibilityValue={{ text: digits(left) }}
            testID="time-left"
            style={[styles.clock, hurry && styles.hurry]}
        >
            <Timer
                size={18}
                color={hurry ? colors.destructive : colors.foreground}
            />
            <Text
                variant="label"
                color={hurry ? 'destructive' : 'foreground'}
                style={styles.digits}
            >
                {digits(left)}
            </Text>
        </View>
    );
}

const styles = StyleSheet.create({
    clock: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: space(1.5),
        paddingHorizontal: space(3),
        paddingVertical: space(1.5),
        borderRadius: radius.full,
        backgroundColor: colors.muted,
    },
    hurry: { backgroundColor: colors.destructiveSoft },
    digits: { fontVariant: ['tabular-nums'] },
});
