import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { useForm, useWatch } from 'react-hook-form';
import { FormError } from '@/components/form-error';
import { Segments } from '@/components/segments';
import {
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Form } from '@/components/ui/form';
import { MorphButton } from '@/components/ui/morph-button';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import type { Timer } from '../api/study';
import { useTimerActions } from '../hooks/use-timer';
import { clockSchema, ranges } from '../schemas/room';
import { Field, SwitchField } from './fields';

const lengths = [
    'focusMinutes',
    'shortBreakMinutes',
    'longBreakMinutes',
    'rounds',
] as const;

/** Lives inside an open dialog only, so it always starts from the clock as it is. */
export function ClockForm({
    roomId,
    timer,
    onDone,
}: {
    roomId: string | null;
    timer: Timer;
    onDone: () => void;
}) {
    const t = useTranslations('room.clock');
    const message = useErrorMessage();
    const { configure } = useTimerActions(roomId);
    const form = useForm({
        resolver: zodResolver(clockSchema),
        defaultValues: {
            mode: timer.mode,
            focusMinutes: timer.focusMinutes,
            shortBreakMinutes: timer.shortBreakMinutes,
            longBreakMinutes: timer.longBreakMinutes,
            rounds: timer.rounds,
            guestsControl: timer.guestsControl,
        },
    });
    const mode = useWatch({ control: form.control, name: 'mode' });
    return (
        <>
            <DialogHeader>
                <DialogTitle>{t('formTitle')}</DialogTitle>
                <DialogDescription>
                    {t(timer.status === 'IDLE' ? 'formText' : 'formRunning')}
                </DialogDescription>
            </DialogHeader>
            <Form {...form}>
                <form
                    noValidate
                    className="grid gap-5"
                    onSubmit={form.handleSubmit((settings) =>
                        configure.mutate(settings, { onSuccess: onDone }),
                    )}
                >
                    {timer.status === 'IDLE' && (
                        <Segments
                            label={t('mode')}
                            value={mode}
                            items={[
                                { value: 'POMODORO', text: t('pomodoro') },
                                { value: 'FREE', text: t('freeMode') },
                            ]}
                            onChange={(value) => form.setValue('mode', value)}
                        />
                    )}
                    {mode === 'POMODORO' ? (
                        <div className="grid grid-cols-2 items-start gap-4">
                            {lengths.map((name) => (
                                <Field
                                    key={name}
                                    name={name}
                                    label={t(name)}
                                    type="number"
                                    inputMode="numeric"
                                    min={ranges[name][0]}
                                    max={ranges[name][1]}
                                />
                            ))}
                        </div>
                    ) : (
                        <p className="text-muted-foreground font-semibold">
                            {t('freeText')}
                        </p>
                    )}
                    {roomId && (
                        <SwitchField
                            name="guestsControl"
                            label={t('guestsControl')}
                            hint={t('guestsControlHint')}
                        />
                    )}
                    <FormError>
                        {configure.error && message(configure.error)}
                    </FormError>
                    <MorphButton
                        type="submit"
                        className="justify-self-end"
                        phase={configure.isPending ? 'busy' : 'idle'}
                        busyLabel={t('saving')}
                    >
                        {t('save')}
                    </MorphButton>
                </form>
            </Form>
        </>
    );
}
