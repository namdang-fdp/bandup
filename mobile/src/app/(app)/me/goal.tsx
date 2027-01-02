import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';
import {
    levels,
    profileSchema,
} from '../../../../../frontend/src/features/identity/schemas/identity';
import {
    toUpdate,
    toValues,
} from '../../../../../frontend/src/features/identity/utils/profile';
import { fromIsoDate, toIsoDate } from '../../../../../frontend/src/lib/dates';
import { Button } from '~/components/button';
import { Options } from '~/components/choices';
import { FormError } from '~/components/form-error';
import { CalendarDays } from '~/components/icons';
import { Load } from '~/components/load';
import { Screen } from '~/components/screen';
import { Stepper } from '~/components/stepper';
import { Text } from '~/components/text';
import { toast } from '~/components/toast';
import { updateProfile, type Profile } from '~/features/identity/api';
import { useProfile, useProfileMutation } from '~/features/identity/hooks';
import { useErrorMessage } from '~/lib/api/use-error-message';
import { useForm } from '~/lib/use-form';
import { space } from '~/theme';

/** The exam, the level to reach and the day of the exam. */
export default function GoalPage() {
    return (
        <Load query={useProfile()}>
            {(profile) => <GoalForm profile={profile} />}
        </Load>
    );
}

function GoalForm({ profile }: { profile: Profile }) {
    const t = useTranslations('identity');
    const locale = useLocale();
    const message = useErrorMessage();
    const save = useProfileMutation(updateProfile);
    const form = useForm(profileSchema, toValues(profile));
    const { values, errors } = form;
    const store = (next: typeof values) =>
        save.mutate(toUpdate(next), {
            onSuccess: () => {
                toast({
                    title: t('toast.goalSaved.title'),
                });
                router.back();
            },
        });
    const pickDate = () =>
        DateTimePickerAndroid.open({
            value: fromIsoDate(values.date) ?? new Date(),
            minimumDate: new Date(),
            mode: 'date',
            onChange: ({ type }, date) => {
                if (type === 'set' && date) form.set('date', toIsoDate(date));
            },
        });
    return (
        <Screen edges={['bottom']}>
            <View style={styles.field}>
                <Text variant="strong">{t('exam')}</Text>
                <Options
                    label={t('exam')}
                    value={values.exam}
                    onChange={(exam) => {
                        if (exam !== values.exam)
                            form.reset({
                                ...values,
                                exam,
                                // A band always has a value; a level is picked.
                                level: exam === 'IELTS' ? '6.5' : '',
                            });
                    }}
                    items={(['VSTEP', 'IELTS'] as const).map((exam) => ({
                        value: exam,
                        text: exam,
                        hint: t(`examHint.${exam}`),
                    }))}
                />
            </View>
            {values.exam === 'VSTEP' && (
                <View style={styles.field}>
                    <Text variant="strong">{t('targetLevel')}</Text>
                    <Options
                        label={t('targetLevel')}
                        value={values.level}
                        onChange={(level) => form.set('level', level)}
                        items={levels.VSTEP.map((level) => ({
                            value: level,
                            text: level,
                        }))}
                    />
                    <FormError>
                        {errors.level && t('validation.level')}
                    </FormError>
                </View>
            )}
            {values.exam === 'IELTS' && (
                <Stepper
                    label={t('targetBand')}
                    values={levels.IELTS}
                    value={values.level}
                    onChange={(level) => form.set('level', level)}
                />
            )}
            {!!values.exam && (
                <View style={styles.field}>
                    <Text variant="strong">{t('examDate')}</Text>
                    <Button
                        variant="plain"
                        icon={CalendarDays}
                        onPress={pickDate}
                    >
                        {fromIsoDate(values.date)?.toLocaleDateString(locale, {
                            day: '2-digit',
                            month: '2-digit',
                            year: 'numeric',
                        }) ?? t('chooseDate')}
                    </Button>
                    {!!values.date && (
                        <Button
                            variant="link"
                            onPress={() => form.set('date', '')}
                        >
                            {t('clearDate')}
                        </Button>
                    )}
                </View>
            )}
            <FormError>
                {save.error ? message(save.error) : undefined}
            </FormError>
            <Button
                busy={save.isPending}
                disabled={!values.exam}
                testID="save-goal"
                onPress={form.submit(store)}
            >
                {t('saveChanges')}
            </Button>
            {!!profile.targetExam && (
                <Button
                    variant="link"
                    disabled={save.isPending}
                    onPress={() =>
                        store({
                            ...toValues(profile),
                            exam: '',
                            level: '',
                            date: '',
                        })
                    }
                >
                    {t('clearGoal')}
                </Button>
            )}
        </Screen>
    );
}

const styles = StyleSheet.create({ field: { gap: space(2) } });
