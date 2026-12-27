'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { DateField } from '@/components/date-field';
import { FormError } from '@/components/form-error';
import { ListState } from '@/components/list-state';
import { Button } from '@/components/ui/button';
import {
    Form,
    FormControl,
    FormField,
    FormItem,
    FormLabel,
} from '@/components/ui/form';
import { MorphButton } from '@/components/ui/morph-button';
import { Textarea } from '@/components/ui/textarea';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import { toIsoDate } from '@/lib/dates';
import { said, useAnnounce, useCurrentNotice } from '../hooks/use-admin-data';
import { endOfDay } from '../utils/days';

/** The line above every page. Saying a new one shows it again to those who closed the last. */
export function AnnouncementForm() {
    const notice = useCurrentNotice();
    return (
        <ListState query={notice} rows={1}>
            {(now) => (
                <Fields key={now.text} now={now.text ? now : undefined} />
            )}
        </ListState>
    );
}

const schema = z.object({
    text: z.string().trim().min(1).max(300),
    textEn: z.string().max(300),
    endsOn: z.string(),
});

function Fields({
    now,
}: {
    now?: { text: string; textEn: string | null; endsAt: string | null };
}) {
    const t = useTranslations('admin.notice');
    const message = useErrorMessage();
    const announce = useAnnounce();
    const form = useForm<z.infer<typeof schema>>({
        resolver: zodResolver(schema),
        defaultValues: {
            text: now?.text ?? '',
            textEn: now?.textEn ?? '',
            endsOn: now?.endsAt ? toIsoDate(new Date(now.endsAt)) : '',
        },
    });
    const saving = announce.isPending && !!announce.variables;
    return (
        <Form {...form}>
            <form
                noValidate
                className="grid gap-5"
                onSubmit={form.handleSubmit(({ text, textEn, endsOn }) =>
                    announce.mutate(
                        {
                            text,
                            textEn: textEn.trim() || undefined,
                            endsAt: endOfDay(endsOn),
                        },
                        { onSuccess: () => said(t('shown'), t('shownText')) },
                    ),
                )}
            >
                {(['text', 'textEn'] as const).map((name) => (
                    <FormField
                        key={name}
                        control={form.control}
                        name={name}
                        render={({ field, fieldState }) => (
                            <FormItem>
                                <FormLabel>{t(name)}</FormLabel>
                                <FormControl>
                                    <Textarea
                                        {...field}
                                        rows={2}
                                        maxLength={300}
                                        placeholder={t(`${name}Example`)}
                                    />
                                </FormControl>
                                {fieldState.error && (
                                    <p
                                        role="alert"
                                        className="text-destructive text-sm font-semibold"
                                    >
                                        {t('needed')}
                                    </p>
                                )}
                            </FormItem>
                        )}
                    />
                ))}
                <DateField name="endsOn" label={t('endsOn')} />
                <FormError>
                    {announce.error && message(announce.error)}
                </FormError>
                <div className="flex flex-wrap justify-end gap-3">
                    {now && (
                        <Button
                            type="button"
                            variant="outline"
                            disabled={announce.isPending}
                            onClick={() => announce.mutate(null)}
                        >
                            {t('takeDown')}
                        </Button>
                    )}
                    <MorphButton
                        type="submit"
                        phase={saving ? 'busy' : 'idle'}
                        busyLabel={t('saving')}
                        disabled={!!now && !form.formState.isDirty}
                    >
                        {t(now ? 'replace' : 'show')}
                    </MorphButton>
                </div>
            </form>
        </Form>
    );
}
