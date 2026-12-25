'use client';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useId } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { FormError } from '@/components/form-error';
import { ListState } from '@/components/list-state';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { MorphButton } from '@/components/ui/morph-button';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Workspace } from '@/components/workspace';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import type { Habit, SaveHabit } from '../api/habit';
import { useHabit, useSaveHabit } from '../hooks/use-habit';
import { useToast } from '../hooks/use-toast';
import { TodayCard } from './today-card';

const goals = [10, 20, 40] as const;
/** Every half hour from 05:00 to 23:00, as Spring takes them. */
const times = Array.from({ length: 37 }, (_, i) => {
    const minutes = 5 * 60 + i * 30;
    return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${minutes % 60 ? '30' : '00'}`;
});

const toValues = (habit: Habit): SaveHabit => ({
    goalMinutes: habit.goalMinutes ?? 20,
    reminderEnabled: habit.reminderEnabled,
    reminderTime: habit.reminderTime ?? '20:00',
});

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
    const identity = useTranslations('identity');
    const id = useId();
    const toast = useToast();
    const message = useErrorMessage();
    const save = useSaveHabit();
    // Not `values`: the habit is read again now and then, which must not undo a choice.
    const { control, handleSubmit, reset, formState } = useForm({
        defaultValues: toValues(habit),
    });
    const enabled = useWatch({ control, name: 'reminderEnabled' });
    const zone = `zones.${habit.timezone}` as 'zones.Asia/Ho_Chi_Minh';
    return (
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
                    <Controller
                        control={control}
                        name="goalMinutes"
                        render={({ field }) => (
                            <ToggleGroup
                                type="single"
                                aria-labelledby={`${id}-goal`}
                                className="grid w-full items-stretch gap-3 sm:grid-cols-3"
                                value={String(field.value)}
                                onValueChange={(next) =>
                                    next && field.onChange(Number(next))
                                }
                            >
                                {goals.map((minutes) => (
                                    <ToggleGroupItem
                                        key={minutes}
                                        value={String(minutes)}
                                        className="border-input bg-card hover:border-ring hover:bg-accent hover:text-foreground data-[state=on]:border-primary data-[state=on]:bg-brand-soft data-[state=on]:text-foreground h-auto flex-col gap-1 rounded-2xl border-2 px-3 py-4 whitespace-normal first:rounded-2xl last:rounded-2xl"
                                    >
                                        <span className="font-heading text-2xl font-extrabold">
                                            {t('goal.minutes', { minutes })}
                                        </span>{' '}
                                        <span className="text-muted-foreground text-sm font-semibold">
                                            {t(`goal.hint.${minutes}`)}
                                        </span>
                                    </ToggleGroupItem>
                                ))}
                            </ToggleGroup>
                        )}
                    />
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
                    <Controller
                        control={control}
                        name="reminderEnabled"
                        render={({ field }) => (
                            <div className="flex min-h-11 items-center gap-3">
                                <Switch
                                    id={`${id}-on`}
                                    checked={field.value}
                                    onCheckedChange={field.onChange}
                                />
                                <Label
                                    htmlFor={`${id}-on`}
                                    className="flex-1 py-3 text-base"
                                >
                                    {t('reminder.switch')}
                                </Label>
                            </div>
                        )}
                    />
                    {enabled && (
                        <Controller
                            control={control}
                            name="reminderTime"
                            render={({ field }) => (
                                <div className="grid justify-items-start gap-2">
                                    <Label htmlFor={`${id}-time`}>
                                        {t('reminder.time')}
                                    </Label>
                                    <Select
                                        value={field.value}
                                        onValueChange={field.onChange}
                                    >
                                        <SelectTrigger
                                            id={`${id}-time`}
                                            aria-describedby={`${id}-zone`}
                                            className="w-40"
                                        >
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {times.map((time) => (
                                                <SelectItem
                                                    key={time}
                                                    value={time}
                                                >
                                                    {time}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <p
                                        id={`${id}-zone`}
                                        className="text-muted-foreground text-sm font-semibold"
                                    >
                                        {t('reminder.zone', {
                                            zone: identity.has(zone)
                                                ? identity(zone)
                                                : habit.timezone,
                                        })}{' '}
                                        <Link
                                            href="/account/settings"
                                            className="text-brand-text underline underline-offset-4"
                                        >
                                            {t('reminder.changeZone')}
                                        </Link>
                                    </p>
                                </div>
                            )}
                        />
                    )}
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
    );
}
