'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { DateField } from '@/components/date-field';
import { FormError } from '@/components/form-error';
import { ListState } from '@/components/list-state';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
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
import {
    said,
    useGivenUses,
    useGiveUses,
    useWithdrawUses,
} from '../hooks/use-admin-data';
import { endOfDay } from '../utils/days';
import { useFormats } from '../utils/format';
import { Nothing, Panel } from './panel';

const uses = [
    'AI_WRITING_GRADING',
    'AI_SPEAKING_LIVE',
    'SPEAKING_FAST_PASS',
    'AI_TEST_IMPORT',
] as const;

/** Uses on top of the plan, given by hand. */
export function Given({ userId }: { userId: string }) {
    const t = useTranslations('admin.given');
    const billing = useTranslations('billing.features');
    const { date } = useFormats();
    const given = useGivenUses(userId, true);
    const withdraw = useWithdrawUses(userId);
    const [giving, give] = useState(false);
    const nameOf = (feature: string) => {
        const known = uses.find((one) => one === feature);
        return known ? billing(`${known}.name`) : feature;
    };
    return (
        <Panel
            title={t('title')}
            hint={t('hint')}
            span={2}
            actions={
                <Button variant="outline" size="sm" onClick={() => give(true)}>
                    {t('give')}
                </Button>
            }
        >
            <ListState query={given} rows={1}>
                {(all) =>
                    all.length ? (
                        <ul className="grid max-h-80 divide-y overflow-y-auto">
                            {all.map((one) => (
                                <li
                                    key={one.id}
                                    className="flex items-center gap-3 py-2 first:pt-0"
                                >
                                    <div className="min-w-0 flex-1">
                                        <p className="font-bold">
                                            {nameOf(one.feature)}
                                        </p>
                                        <p className="text-muted-foreground font-medium break-words">
                                            {[
                                                t('used', {
                                                    used: one.used,
                                                    granted: one.granted,
                                                }),
                                                one.endsAt &&
                                                    t('until', {
                                                        date: date(one.endsAt),
                                                    }),
                                                one.note,
                                            ]
                                                .filter(Boolean)
                                                .join(' · ')}
                                        </p>
                                    </div>
                                    {one.used < one.granted && (
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            disabled={withdraw.isPending}
                                            aria-label={t('withdraw', {
                                                name: nameOf(one.feature),
                                            })}
                                            onClick={() =>
                                                withdraw.mutate(one.id)
                                            }
                                        >
                                            <X className="size-5" />
                                        </Button>
                                    )}
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <Nothing>{t('none')}</Nothing>
                    )
                }
            </ListState>
            <Dialog open={giving} onOpenChange={give}>
                <DialogContent closeLabel={t('close')}>
                    <DialogHeader>
                        <DialogTitle>{t('give')}</DialogTitle>
                        <DialogDescription>{t('hint')}</DialogDescription>
                    </DialogHeader>
                    <GiveForm userId={userId} onDone={() => give(false)} />
                </DialogContent>
            </Dialog>
        </Panel>
    );
}

const schema = z.object({
    feature: z.enum(uses),
    uses: z
        .string()
        .regex(/^\d+$/)
        .refine((value) => Number(value) >= 1 && Number(value) <= 1000),
    endsOn: z.string(),
    note: z.string().max(200),
});

function GiveForm({ userId, onDone }: { userId: string; onDone: () => void }) {
    const t = useTranslations('admin.given');
    const choose = useTranslations('admin.choose');
    const billing = useTranslations('billing.features');
    const message = useErrorMessage();
    const give = useGiveUses(userId);
    const form = useForm<z.infer<typeof schema>>({
        resolver: zodResolver(schema),
        defaultValues: { feature: uses[0], uses: '5', endsOn: '', note: '' },
    });
    return (
        <Form {...form}>
            <form
                noValidate
                className="grid gap-5"
                onSubmit={form.handleSubmit(({ endsOn, note, ...values }) =>
                    give.mutate(
                        {
                            feature: values.feature,
                            uses: Number(values.uses),
                            endsAt: endOfDay(endsOn),
                            note: note.trim() || undefined,
                        },
                        {
                            onSuccess: () => {
                                said(t('doneTitle'), t('doneText'));
                                onDone();
                            },
                        },
                    ),
                )}
            >
                <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_7rem]">
                    <FormField
                        control={form.control}
                        name="feature"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>{t('feature')}</FormLabel>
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
                                        {uses.map((code) => (
                                            <SelectItem key={code} value={code}>
                                                {billing(`${code}.name`)}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </FormItem>
                        )}
                    />
                    <FormField
                        control={form.control}
                        name="uses"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>{t('count')}</FormLabel>
                                <FormControl>
                                    <Input
                                        {...field}
                                        inputMode="numeric"
                                        autoComplete="off"
                                        className="tabular-nums"
                                    />
                                </FormControl>
                            </FormItem>
                        )}
                    />
                </div>
                {form.formState.errors.uses && (
                    <p
                        role="alert"
                        className="text-destructive -mt-3 text-sm font-semibold"
                    >
                        {t('countRange')}
                    </p>
                )}
                <DateField name="endsOn" label={choose('endsOn')} />
                <FormField
                    control={form.control}
                    name="note"
                    render={({ field }) => (
                        <FormItem>
                            <FormLabel>{choose('note')}</FormLabel>
                            <FormControl>
                                <Input
                                    {...field}
                                    maxLength={200}
                                    autoComplete="off"
                                    placeholder={t('noteExample')}
                                />
                            </FormControl>
                        </FormItem>
                    )}
                />
                <FormError>{give.error && message(give.error)}</FormError>
                <MorphButton
                    type="submit"
                    className="justify-self-end"
                    phase={give.isPending ? 'busy' : 'idle'}
                    busyLabel={choose('saving')}
                >
                    {t('give')}
                </MorphButton>
            </form>
        </Form>
    );
}
