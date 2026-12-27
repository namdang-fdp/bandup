'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { DateField } from '@/components/date-field';
import { FormError } from '@/components/form-error';
import { Button } from '@/components/ui/button';
import {
    Form,
    FormControl,
    FormField,
    FormItem,
    FormLabel,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { MorphButton } from '@/components/ui/morph-button';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import type { FeatureCode } from '../api/admin';
import { useChoosePerson } from '../hooks/use-admin-data';
import { endOfDay } from '../utils/days';

const schema = z.object({ endsOn: z.string(), note: z.string().max(200) });

/** Until when and why one person gets one feature. Neither has to be said. */
export function ChooseForm({
    feature,
    userId,
    onDone,
    onCancel,
}: {
    feature: FeatureCode;
    userId: string;
    onDone: () => void;
    onCancel: () => void;
}) {
    const t = useTranslations('admin.choose');
    const message = useErrorMessage();
    const choose = useChoosePerson();
    const form = useForm({
        resolver: zodResolver(schema),
        defaultValues: { endsOn: '', note: '' },
    });
    return (
        <Form {...form}>
            <form
                noValidate
                className="grid gap-5"
                onSubmit={form.handleSubmit(({ endsOn, note }) =>
                    choose.mutate(
                        {
                            feature,
                            userId,
                            endsAt: endOfDay(endsOn),
                            note: note.trim() || undefined,
                        },
                        { onSuccess: onDone },
                    ),
                )}
            >
                <DateField name="endsOn" label={t('endsOn')} />
                <FormField
                    name="note"
                    render={({ field }) => (
                        <FormItem>
                            <FormLabel>{t('note')}</FormLabel>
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
                <FormError>{choose.error && message(choose.error)}</FormError>
                <div className="flex flex-wrap justify-end gap-3">
                    <Button type="button" variant="ghost" onClick={onCancel}>
                        {t('cancel')}
                    </Button>
                    <MorphButton
                        type="submit"
                        phase={choose.isPending ? 'busy' : 'idle'}
                        busyLabel={t('saving')}
                    >
                        {t('open')}
                    </MorphButton>
                </div>
            </form>
        </Form>
    );
}
