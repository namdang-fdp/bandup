'use client';

import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { FormError } from '@/components/form-error';
import { ListState } from '@/components/list-state';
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
import type { Setting, SettingCode } from '../api/admin';
import { said, useSaveSettings, useSettings } from '../hooks/use-admin-data';
import { amountOf, refuses } from '../utils/amounts';

/** A few numbers that are saved together. */
export function Limits({ codes }: { codes: SettingCode[] }) {
    const settings = useSettings();
    return (
        <ListState query={settings} rows={1}>
            {(all) => {
                const shown = codes.flatMap(
                    (code) => all.find((one) => one.code === code) ?? [],
                );
                return (
                    <Fields
                        // What somebody saved elsewhere takes the place of what stands here.
                        key={shown.map(({ updatedAt }) => updatedAt).join()}
                        settings={shown}
                    />
                );
            }}
        </ListState>
    );
}

function Fields({ settings }: { settings: Setting[] }) {
    const t = useTranslations('admin.limit');
    const message = useErrorMessage();
    const save = useSaveSettings();
    const form = useForm<Record<string, string>>({
        defaultValues: Object.fromEntries(
            settings.map(({ code, amount }) => [code, `${amount ?? ''}`]),
        ),
    });
    const { dirtyFields } = form.formState;
    const changed = settings.filter(({ code }) => dirtyFields[code]);
    return (
        <Form {...form}>
            <form
                noValidate
                className="grid gap-4"
                onSubmit={form.handleSubmit((values) =>
                    save.mutate(
                        Object.fromEntries(
                            changed.map(({ code }) => [
                                code,
                                amountOf(values[code]),
                            ]),
                        ),
                        { onSuccess: () => said(t('saved'), t('savedText')) },
                    ),
                )}
            >
                {settings.map((setting) => (
                    <FormField
                        key={setting.code}
                        name={setting.code}
                        rules={{
                            validate: (value: string) => {
                                const why = refuses(setting, value);
                                return why
                                    ? t(why, {
                                          min: setting.min,
                                          max: setting.max,
                                      })
                                    : true;
                            },
                        }}
                        render={({ field, fieldState: { error } }) => (
                            <FormItem className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1">
                                <FormLabel className="leading-snug font-semibold">
                                    {t(`name.${setting.code}`)}
                                </FormLabel>
                                <div className="flex items-center gap-2">
                                    <FormControl>
                                        <Input
                                            {...field}
                                            inputMode={
                                                setting.whole
                                                    ? 'numeric'
                                                    : 'decimal'
                                            }
                                            autoComplete="off"
                                            placeholder={
                                                setting.optional
                                                    ? t('none')
                                                    : undefined
                                            }
                                            className="w-32 text-right font-bold tabular-nums"
                                        />
                                    </FormControl>
                                    <span className="text-muted-foreground w-12 font-semibold">
                                        {t(`unit.${setting.code}`)}
                                    </span>
                                </div>
                                {error && (
                                    <p
                                        role="alert"
                                        className="text-destructive col-span-2 text-sm font-semibold"
                                    >
                                        {error.message}
                                    </p>
                                )}
                            </FormItem>
                        )}
                    />
                ))}
                <FormError>{save.error && message(save.error)}</FormError>
                <MorphButton
                    type="submit"
                    className="justify-self-end"
                    disabled={!changed.length}
                    phase={save.isPending ? 'busy' : 'idle'}
                    busyLabel={t('saving')}
                >
                    {t('save')}
                </MorphButton>
            </form>
        </Form>
    );
}
