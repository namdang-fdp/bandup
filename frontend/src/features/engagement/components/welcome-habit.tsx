import { useTranslations } from 'next-intl';
import { FormProvider, useForm } from 'react-hook-form';
import { FormError } from '@/components/form-error';
import { ListState } from '@/components/list-state';
import { MorphButton } from '@/components/ui/morph-button';
import { WelcomeScreen, welcomeTitle } from '@/components/welcome-screen';
import { useMark } from '@/lib/auth/profile';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import type { Habit } from '../api/habit';
import { useHabit, useSaveHabit } from '../hooks/use-habit';
import { MinutesField, ReminderFields, toValues } from './habit-fields';

export function WelcomeHabit({
    onBack,
    onDone,
}: {
    onBack: () => void;
    onDone: () => void;
}) {
    const t = useTranslations('welcome');
    const engagement = useTranslations('engagement');
    const mark = useMark();
    const done = () => {
        mark('HABIT');
        onDone();
    };
    return (
        <WelcomeScreen
            step={3}
            line={t('habit.line')}
            title={engagement('goal.title')}
            onBack={onBack}
            onSkip={done}
        >
            <ListState query={useHabit()} rows={3}>
                {(habit) => <Fields habit={habit} onSaved={done} />}
            </ListState>
        </WelcomeScreen>
    );
}

function Fields({ habit, onSaved }: { habit: Habit; onSaved: () => void }) {
    const t = useTranslations('welcome');
    const engagement = useTranslations('engagement');
    const message = useErrorMessage();
    const save = useSaveHabit();
    const form = useForm({ defaultValues: toValues(habit) });
    return (
        <FormProvider {...form}>
            <form
                className="flex flex-1 flex-col gap-6"
                onSubmit={form.handleSubmit((values) =>
                    save.mutate(values, { onSuccess: onSaved }),
                )}
            >
                <MinutesField labelledBy={welcomeTitle} />
                <div>
                    <ReminderFields zone={habit.timezone} />
                    <p className="text-muted-foreground mt-2 text-sm font-semibold text-pretty">
                        {engagement('reminder.text')}
                    </p>
                </div>
                <FormError>{save.error && message(save.error)}</FormError>
                <MorphButton
                    type="submit"
                    size="lg"
                    className="mt-auto"
                    phase={save.isPending ? 'busy' : 'idle'}
                    busyLabel={engagement('saving')}
                >
                    {t('next')}
                </MorphButton>
            </form>
        </FormProvider>
    );
}
