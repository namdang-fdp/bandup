'use client';

import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { FormError } from '@/components/form-error';
import { ListState } from '@/components/list-state';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { MorphButton } from '@/components/ui/morph-button';
import { Workspace } from '@/components/workspace';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import type { Habit } from '../api/habit';
import { useHabit, useSaveHabit } from '../hooks/use-habit';
import { useToast } from '../hooks/use-toast';
import { MinutesField, ReminderFields, toValues } from './habit-fields';
import { TodayCard } from './today-card';

/** The same page for the first choice and for every change after it. */
export function HabitPage() {
    const t = useTranslations('engagement');
    const identity = useTranslations('identity');
    return (
        <Workspace
            title={t('title')}
            description={t('description')}
            back={{ href: '/account', text: identity('profile') }}
        >
            <TodayCard />
            <ListState query={useHabit()}>
                {(habit) => <HabitForm habit={habit} />}
            </ListState>
        </Workspace>
    );
}

function HabitForm({ habit }: { habit: Habit }) {
    const t = useTranslations('engagement');
    const id = useId();
    const toast = useToast();
    const message = useErrorMessage();
    const save = useSaveHabit();
    // Not `values`: the habit is read again now and then, which must not undo a choice.
    const form = useForm({ defaultValues: toValues(habit) });
    const { handleSubmit, reset, formState } = form;
    return (
        <FormProvider {...form}>
            <form
                className="grid gap-6"
                onSubmit={handleSubmit((values) =>
                    save.mutate(values, {
                        onSuccess: (next) => {
                            reset(toValues(next));
                            toast.success('saved');
                        },
                    }),
                )}
            >
                <Card className="enter [--i:1]">
                    <CardHeader>
                        <CardTitle>
                            <h2 id={`${id}-goal`} className="text-2xl">
                                {t('goal.title')}
                            </h2>
                        </CardTitle>
                        <CardDescription>{t('goal.text')}</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <MinutesField labelledBy={`${id}-goal`} />
                    </CardContent>
                </Card>
                <Card className="enter [--i:2]">
                    <CardHeader>
                        <CardTitle>
                            <h2 className="text-2xl">{t('reminder.title')}</h2>
                        </CardTitle>
                        <CardDescription>{t('reminder.text')}</CardDescription>
                    </CardHeader>
                    <CardContent className="grid gap-5">
                        <ReminderFields zone={habit.timezone} />
                    </CardContent>
                </Card>
                <FormError>{save.error && message(save.error)}</FormError>
                <MorphButton
                    type="submit"
                    size="lg"
                    className="min-w-40 justify-self-end"
                    disabled={habit.goalMinutes !== null && !formState.isDirty}
                    phase={save.isPending ? 'busy' : 'idle'}
                    busyLabel={t('saving')}
                >
                    {t('save')}
                </MorphButton>
            </form>
        </FormProvider>
    );
}
