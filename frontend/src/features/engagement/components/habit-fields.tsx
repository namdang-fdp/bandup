import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useId } from 'react';
import { Controller, useWatch } from 'react-hook-form';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import type { Habit, SaveHabit } from '../api/habit';

const goals = [10, 20, 40] as const;
/** Every half hour from 05:00 to 23:00, as Spring takes them. */
const times = Array.from({ length: 37 }, (_, i) => {
    const minutes = 5 * 60 + i * 30;
    return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${minutes % 60 ? '30' : '00'}`;
});

export const toValues = (habit: Habit): SaveHabit => ({
    goalMinutes: habit.goalMinutes ?? 20,
    reminderEnabled: habit.reminderEnabled,
    reminderTime: habit.reminderTime ?? '20:00',
});

export function MinutesField({ labelledBy }: { labelledBy: string }) {
    const t = useTranslations('engagement');
    return (
        <Controller
            name="goalMinutes"
            render={({ field }) => (
                <ToggleGroup
                    type="single"
                    aria-labelledby={labelledBy}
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
    );
}

/** The mail is off until the learner wants it; the hour shows once it is on. */
export function ReminderFields({ zone }: { zone: string }) {
    const t = useTranslations('engagement');
    const identity = useTranslations('identity');
    const id = useId();
    const enabled = useWatch<SaveHabit, 'reminderEnabled'>({
        name: 'reminderEnabled',
    });
    const name = `zones.${zone}` as 'zones.Asia/Ho_Chi_Minh';
    return (
        <>
            <Controller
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
                                        <SelectItem key={time} value={time}>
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
                                    zone: identity.has(name)
                                        ? identity(name)
                                        : zone,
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
        </>
    );
}
