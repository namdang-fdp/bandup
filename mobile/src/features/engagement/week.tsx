import { StyleSheet, View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';
import { Check, Minus } from '~/components/icons';
import { Text } from '~/components/text';
import { fromIsoDate } from '../../../../frontend/src/lib/dates';
import { colors, radius, space } from '~/theme';
import type { Habit } from './api';

/** Monday to Sunday, with the days something was studied. */
export function Week({ habit: { week, today } }: { habit: Habit }) {
    const t = useTranslations('engagement.today');
    const locale = useLocale();
    return (
        <View accessibilityLabel={t('week')} style={styles.week}>
            {week.map(({ date, status }) => {
                const day = fromIsoDate(date)!;
                const now = date === today;
                return (
                    <View
                        key={date}
                        accessible
                        accessibilityLabel={[
                            day.toLocaleDateString(locale, { weekday: 'long' }),
                            now && t('now'),
                            t(`status.${status}`),
                        ]
                            .filter(Boolean)
                            .join(', ')}
                        style={styles.day}
                    >
                        <Text
                            variant="caption"
                            color={now ? 'brandText' : 'mutedForeground'}
                            maxFontSizeMultiplier={1.4}
                        >
                            {/* Hermes writes "Th 2" where browsers write "T2". */}
                            {locale === 'vi'
                                ? day.getDay()
                                    ? `T${day.getDay() + 1}`
                                    : 'CN'
                                : day.toLocaleDateString(locale, {
                                      weekday: 'short',
                                  })}
                        </Text>
                        <View
                            style={[
                                styles.dot,
                                status === 'LEARNED' && styles.learned,
                                status === 'RESTED' && styles.rested,
                                now && styles.now,
                            ]}
                        >
                            {status === 'LEARNED' && (
                                <Check
                                    size={18}
                                    strokeWidth={3}
                                    color={colors.primaryForeground}
                                />
                            )}
                            {status === 'RESTED' && (
                                <Minus size={18} color={colors.streakText} />
                            )}
                        </View>
                    </View>
                );
            })}
        </View>
    );
}

const styles = StyleSheet.create({
    week: { flexDirection: 'row', justifyContent: 'space-between' },
    day: { flex: 1, alignItems: 'center', gap: space(1) },
    dot: {
        width: 32,
        height: 32,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: radius.full,
        backgroundColor: colors.muted,
    },
    learned: { backgroundColor: colors.primary },
    rested: { backgroundColor: colors.streakSoft },
    now: { borderWidth: 2, borderColor: colors.primary },
});
