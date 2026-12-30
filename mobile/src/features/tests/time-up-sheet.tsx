import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useTranslations } from 'use-intl';
import { Button } from '~/components/button';
import { FormError } from '~/components/form-error';
import { Sheet } from '~/components/sheet';
import { Text } from '~/components/text';
import { useCountdown } from '~/lib/use-countdown';
import { usePartName } from '~/lib/use-part-name';
import { colors, radius, space } from '~/theme';
import type { Paper } from './api';
import {
    countOf,
    isAnswered,
    questionsOf,
    type Answer,
    type Item,
} from './questions';

/** Once the time is up nothing can be answered any more, so this stands in front of everything. */
export function TimeUpSheet({
    phase,
    paper: { sections },
    answers,
    stored,
    missed,
    refusedAt,
    error,
    busy,
    onSubmit,
    onLeave,
}: {
    phase: 'open' | 'ending' | 'lost' | 'stored';
    paper: Paper;
    answers: ReadonlyMap<string, Answer>;
    stored: ReadonlyMap<string, Answer>;
    /** The questions whose last answer did not arrive. */
    missed: string[];
    /** Until then the server still takes what is on its way. */
    refusedAt: string | null;
    error?: string;
    busy: boolean;
    onSubmit: () => void;
    onLeave: () => void;
}) {
    const t = useTranslations('practice.attempt');
    const partName = usePartName();
    const seconds = useCountdown(phase === 'ending' ? refusedAt : null);
    const all = sections.flatMap(questionsOf);
    const isMissed = ({ id }: Item) => missed.includes(id);
    const count = countOf(all.filter(isMissed));
    const trying = phase === 'ending' && count > 0;
    return (
        <Sheet open={phase !== 'open'} title={t('timeUp')}>
            <Text accessibilityLiveRegion="polite">
                {phase === 'lost'
                    ? t('timeUpLost', { count })
                    : phase === 'stored'
                      ? t('timeUpStored', {
                            done: countOf(
                                all.filter(({ id }) =>
                                    isAnswered(stored.get(id)),
                                ),
                            ),
                            total: countOf(all),
                        })
                      : trying
                        ? t('timeUpTrying', { count, seconds: seconds ?? 0 })
                        : t('timeUpBusy')}
            </Text>
            {phase === 'lost' &&
                sections.map((section) => {
                    const lost = questionsOf(section).filter(isMissed);
                    if (!lost.length) return null;
                    const part = partName(section.partCode, true);
                    if (section.skill !== 'WRITING')
                        return (
                            <Text key={section.id} variant="strong">
                                {t('lostOf', {
                                    part,
                                    questions: lost
                                        .map(({ label }) => label)
                                        .join(', '),
                                })}
                            </Text>
                        );
                    return lost.map(({ id }) => (
                        <View key={id} style={styles.essay}>
                            <Text variant="strong">{part}</Text>
                            {/* It can be marked and copied, which is all that is left to do. */}
                            <Text selectable>{answers.get(id)?.text}</Text>
                        </View>
                    ));
                })}
            <FormError>{error}</FormError>
            {phase === 'ending' && !error ? (
                <ActivityIndicator color={colors.primary} size="large" />
            ) : (
                <Button onPress={onSubmit} busy={busy} testID="submit-late">
                    {t(phase === 'lost' ? 'submitSaved' : 'submit')}
                </Button>
            )}
            {!busy && (
                <Button variant="plain" onPress={onLeave}>
                    {t('later')}
                </Button>
            )}
        </Sheet>
    );
}

const styles = StyleSheet.create({
    essay: {
        gap: space(2),
        padding: space(4),
        borderRadius: radius.md,
        backgroundColor: colors.muted,
    },
});
