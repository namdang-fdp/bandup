import { zodResolver } from '@hookform/resolvers/zod';
import { FileText, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { FormError } from '@/components/form-error';
import { ListState } from '@/components/list-state';
import { Button } from '@/components/ui/button';
import {
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    Form,
    FormControl,
    FormField,
    FormItem,
    FormLabel,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { MorphButton } from '@/components/ui/morph-button';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import type { Plan, PlannedTest } from '../api/plans';
import { usePlanActions, useTestSearch } from '../hooks/use-plans';
import { planSchema } from '../schemas/room';
import { nextHour, toLocalInput } from '../utils/day';
import { Field } from './fields';

const repeats = ['NONE', 'DAILY', 'WEEKLY'] as const;

/** Lives inside an open dialog only, so it always starts from the saved plan. */
export function PlanForm({
    roomId,
    plan,
    onDone,
}: {
    roomId: string;
    /** The one to change; left out, a new one. */
    plan?: Plan;
    onDone: () => void;
}) {
    const t = useTranslations('room.plans');
    const message = useErrorMessage();
    const { save } = usePlanActions(roomId);
    const [now] = useState(() => Date.now());
    const form = useForm({
        resolver: zodResolver(planSchema),
        defaultValues: {
            title: plan?.title ?? '',
            startsAt: toLocalInput(
                plan ? new Date(plan.startsAt) : nextHour(now),
            ),
            minutes: plan?.minutes ?? 60,
            repeats: plan?.repeats ?? 'NONE',
            test: plan?.test
                ? { id: plan.test.id, title: plan.test.title ?? '' }
                : null,
        },
    });
    return (
        <>
            <DialogHeader>
                <DialogTitle>{t(plan ? 'editTitle' : 'newTitle')}</DialogTitle>
                <DialogDescription>{t('formText')}</DialogDescription>
            </DialogHeader>
            <Form {...form}>
                <form
                    noValidate
                    className="grid gap-5"
                    onSubmit={form.handleSubmit(({ test, ...values }) =>
                        save.mutate(
                            {
                                ...values,
                                planId: plan?.id,
                                startsAt: new Date(
                                    values.startsAt,
                                ).toISOString(),
                                testId: test?.id ?? null,
                            },
                            { onSuccess: onDone },
                        ),
                    )}
                >
                    <Field
                        name="title"
                        label={t('name')}
                        placeholder={t('nameExample')}
                        maxLength={80}
                        autoComplete="off"
                    />
                    <div className="grid gap-5 sm:grid-cols-[3fr_2fr]">
                        <Field
                            name="startsAt"
                            label={t('start')}
                            type="datetime-local"
                        />
                        <Field
                            name="minutes"
                            label={t('length')}
                            type="number"
                            inputMode="numeric"
                            min={10}
                            max={480}
                            step={5}
                        />
                    </div>
                    <FormField
                        name="repeats"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>{t('repeats')}</FormLabel>
                                <Select
                                    value={field.value}
                                    onValueChange={field.onChange}
                                >
                                    <FormControl>
                                        <SelectTrigger className="w-full">
                                            <SelectValue />
                                        </SelectTrigger>
                                    </FormControl>
                                    <SelectContent>
                                        {repeats.map((one) => (
                                            <SelectItem key={one} value={one}>
                                                {t(`repeat.${one}`)}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </FormItem>
                        )}
                    />
                    <FormField
                        name="test"
                        render={({ field }) => (
                            <TestPicker
                                test={field.value}
                                onPick={field.onChange}
                            />
                        )}
                    />
                    <FormError>{save.error && message(save.error)}</FormError>
                    <MorphButton
                        type="submit"
                        className="justify-self-end"
                        phase={save.isPending ? 'busy' : 'idle'}
                        busyLabel={t('saving')}
                    >
                        {t(plan ? 'save' : 'create')}
                    </MorphButton>
                </form>
            </Form>
        </>
    );
}

/** A test for everybody, if there is one. */
function TestPicker({
    test,
    onPick,
}: {
    test: PlannedTest | null;
    onPick: (test: PlannedTest | null) => void;
}) {
    const t = useTranslations('room.plans');
    const [open, setOpen] = useState(false);
    if (test)
        return (
            <div className="grid gap-2">
                <p className="text-sm font-bold">{t('test')}</p>
                <div className="bg-accent flex items-center gap-3 rounded-2xl py-2 pr-2 pl-4">
                    <FileText aria-hidden className="size-5 shrink-0" />
                    <span className="min-w-0 flex-1 font-semibold break-words">
                        {test.title}
                    </span>
                    <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        aria-label={t('noTest')}
                        onClick={() => onPick(null)}
                    >
                        <X aria-hidden />
                    </Button>
                </div>
            </div>
        );
    if (!open)
        return (
            <Button
                type="button"
                variant="outline"
                className="justify-self-start"
                onClick={() => setOpen(true)}
            >
                <FileText aria-hidden />
                {t('pickTest')}
            </Button>
        );
    return <TestSearch onPick={onPick} />;
}

function TestSearch({ onPick }: { onPick: (test: PlannedTest) => void }) {
    const t = useTranslations('room.plans');
    const [typed, type] = useState('');
    const [text, search] = useState('');
    useEffect(() => {
        const timer = setTimeout(() => search(typed.trim()), 300);
        return () => clearTimeout(timer);
    }, [typed]);
    const tests = useTestSearch(text);
    return (
        <div className="grid gap-2">
            <label className="grid gap-2 text-sm font-bold">
                {t('test')}
                <Input
                    autoFocus
                    type="search"
                    value={typed}
                    maxLength={200}
                    placeholder={t('findTest')}
                    autoComplete="off"
                    onChange={({ target }) => type(target.value)}
                    // Enter searches here, it does not send the form.
                    onKeyDown={(event) =>
                        event.key === 'Enter' && event.preventDefault()
                    }
                />
            </label>
            <ListState query={tests} rows={1}>
                {(list) =>
                    list.length ? (
                        <ul className="grid gap-1">
                            {list.map(({ id, title }) => (
                                <li key={id}>
                                    <button
                                        type="button"
                                        className="hover:bg-accent focus-visible:ring-ring/50 flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2 text-left font-semibold outline-none focus-visible:ring-[3px]"
                                        onClick={() => onPick({ id, title })}
                                    >
                                        <FileText
                                            aria-hidden
                                            className="text-muted-foreground size-4 shrink-0"
                                        />
                                        <span className="min-w-0 break-words">
                                            {title}
                                        </span>
                                    </button>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p className="text-muted-foreground text-sm">
                            {t('noTests')}
                        </p>
                    )
                }
            </ListState>
        </div>
    );
}
