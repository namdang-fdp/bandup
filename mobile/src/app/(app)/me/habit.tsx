import { useState } from 'react';
import { router } from 'expo-router';
import { StyleSheet, Switch, View } from 'react-native';
import { useTranslations } from 'use-intl';
import { Button } from '~/components/button';
import { Options } from '~/components/choices';
import { FormError } from '~/components/form-error';
import { Load } from '~/components/load';
import { Panel } from '~/components/panel';
import { Screen } from '~/components/screen';
import { Stepper } from '~/components/stepper';
import { Text } from '~/components/text';
import { toast } from '~/components/toast';
import type { Habit } from '~/features/engagement/api';
import { goals, times, toHabitForm } from '~/features/engagement/habit';
import { useHabit, useSaveHabit } from '~/features/engagement/hooks';
import { useErrorMessage } from '~/lib/api/use-error-message';
import { colors, space, touch } from '~/theme';

/** Minutes a day, and when the mail reminds. */
export default function HabitPage() {
    return (
        <Load query={useHabit()}>{(habit) => <HabitForm habit={habit} />}</Load>
    );
}

function HabitForm({ habit }: { habit: Habit }) {
    const t = useTranslations('engagement');
    const identity = useTranslations('identity');
    const message = useErrorMessage();
    const save = useSaveHabit();
    // Not followed afterwards: a later read must not undo a choice.
    const [values, setValues] = useState(() => toHabitForm(habit));
    const zone = `zones.${habit.timezone}` as 'zones.Asia/Ho_Chi_Minh';
    return (
        <Screen edges={['bottom']}>
            <View style={styles.field}>
                <Text variant="h3">{t('goal.title')}</Text>
                <Options
                    label={t('goal.title')}
                    value={values.goalMinutes}
                    onChange={(goalMinutes) =>
                        setValues({ ...values, goalMinutes })
                    }
                    items={goals.map((minutes) => ({
                        value: minutes as number,
                        text: t('goal.minutes', { minutes }),
                        hint: t(`goal.hint.${minutes}`),
                    }))}
                />
            </View>
            <Panel>
                <View style={styles.line}>
                    <View style={styles.words}>
                        <Text variant="h3">{t('reminder.title')}</Text>
                        <Text variant="caption" color="mutedForeground">
                            {t('reminder.text')}
                        </Text>
                    </View>
                    <Switch
                        accessibilityLabel={t('reminder.switch')}
                        value={values.reminderEnabled}
                        onValueChange={(reminderEnabled) =>
                            setValues({ ...values, reminderEnabled })
                        }
                        trackColor={{ true: colors.primary }}
                        thumbColor={colors.card}
                        style={styles.switch}
                        testID="reminder"
                    />
                </View>
                {values.reminderEnabled && (
                    <>
                        <Stepper
                            label={t('reminder.time')}
                            values={times}
                            value={values.reminderTime}
                            onChange={(reminderTime) =>
                                setValues({ ...values, reminderTime })
                            }
                            testID="reminder-time"
                        />
                        <Text variant="caption" color="mutedForeground">
                            {t('reminder.zone', {
                                zone: identity.has(zone)
                                    ? identity(zone)
                                    : habit.timezone,
                            })}
                        </Text>
                    </>
                )}
            </Panel>
            <FormError>
                {save.error ? message(save.error) : undefined}
            </FormError>
            <Button
                busy={save.isPending}
                testID="save-habit"
                onPress={() =>
                    save.mutate(values, {
                        onSuccess: () => {
                            toast({
                                title: t('toast.saved.title'),
                                text: t('toast.saved.text'),
                            });
                            router.back();
                        },
                    })
                }
            >
                {t('save')}
            </Button>
        </Screen>
    );
}

const styles = StyleSheet.create({
    field: { gap: space(3) },
    line: { flexDirection: 'row', alignItems: 'center', gap: space(3) },
    words: { flex: 1, gap: space(1) },
    switch: { minHeight: touch },
});
