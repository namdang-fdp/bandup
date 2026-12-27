'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { AnimatePresence, motion } from 'motion/react';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import {
    FormControl,
    FormDescription,
    FormField,
    FormItem,
    FormLabel,
} from '@/components/ui/form';
import { MorphButton } from '@/components/ui/morph-button';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import { useAccount } from '@/lib/auth/use-account';
import { useUpdateProfile } from '../hooks/use-identity';
import { useToast } from '../hooks/use-toast';
import { profileSchema } from '../schemas/identity';
import { toUpdate, toValues } from '../utils/profile';
import { FormError } from '@/components/form-error';
import { FieldError, IdentityForm, TextField } from './form-fields';
import { PublicPageCard } from './public-page-card';
import { SettingsTabs } from './settings-tabs';
import { Workspace } from '@/components/workspace';

const zones = [
    'Asia/Ho_Chi_Minh',
    'Asia/Bangkok',
    'Asia/Singapore',
    'Asia/Seoul',
    'Asia/Tokyo',
    'Australia/Sydney',
    'Europe/London',
    'Europe/Paris',
    'America/New_York',
    'America/Los_Angeles',
] as const;

const offset = (zone: string) =>
    new Intl.DateTimeFormat('en', {
        timeZone: zone,
        timeZoneName: 'shortOffset',
    })
        .formatToParts()
        .find(({ type }) => type === 'timeZoneName')?.value;

export function ProfileForm() {
    const t = useTranslations('identity');
    const toast = useToast();
    const { profile } = useAccount();
    const message = useErrorMessage();
    const save = useUpdateProfile();
    const form = useForm({
        resolver: zodResolver(profileSchema),
        defaultValues: toValues(profile),
    });
    const { isDirty } = form.formState;

    return (
        <Workspace
            title={t('settings')}
            back={{ href: '/account', text: t('profile') }}
        >
            <SettingsTabs />
            <IdentityForm
                form={form}
                className="grid gap-6"
                onSubmit={(values) =>
                    // The goal has its own dialog and may be newer than this form.
                    save.mutate(
                        toUpdate({
                            ...toValues(profile),
                            name: values.name,
                            zone: values.zone,
                            explanation: values.explanation,
                        }),
                        {
                            onSuccess: (next) => {
                                form.reset(toValues(next));
                                toast.success('profileSaved');
                            },
                        },
                    )
                }
            >
                <Card className="enter max-w-2xl">
                    <CardHeader>
                        <CardTitle>
                            <h2 className="text-2xl">{t('personalDetails')}</h2>
                        </CardTitle>
                        <CardDescription>
                            {t('personalDetailsText')}
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="grid gap-6">
                        <TextField
                            name="name"
                            label={t('displayName')}
                            placeholder={t('nameExample')}
                            autoComplete="name"
                            maxLength={128}
                        />
                        <FormField
                            control={form.control}
                            name="explanation"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>
                                        {t('explanationLanguage')}
                                    </FormLabel>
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
                                            <SelectItem value="vi">
                                                Tiếng Việt
                                            </SelectItem>
                                            <SelectItem value="en">
                                                English
                                            </SelectItem>
                                        </SelectContent>
                                    </Select>
                                    <FormDescription>
                                        {t('explanationLanguageText')}
                                    </FormDescription>
                                </FormItem>
                            )}
                        />
                        <FormField
                            control={form.control}
                            name="zone"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>{t('timeZone')}</FormLabel>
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
                                            {zones.map((zone) => (
                                                <SelectItem
                                                    key={zone}
                                                    value={zone}
                                                >
                                                    {t(`zones.${zone}`)} (
                                                    {offset(zone)})
                                                </SelectItem>
                                            ))}
                                            {!zones.some(
                                                (zone) =>
                                                    zone === profile.timezone,
                                            ) && (
                                                <SelectItem
                                                    value={profile.timezone}
                                                >
                                                    {profile.timezone}
                                                </SelectItem>
                                            )}
                                        </SelectContent>
                                    </Select>
                                    <FormDescription>
                                        {t('timeZoneText')}
                                    </FormDescription>
                                    <FieldError />
                                </FormItem>
                            )}
                        />
                    </CardContent>
                </Card>
                <AnimatePresence>
                    {isDirty && (
                        <motion.div
                            className="bg-card sticky bottom-4 z-10 grid max-w-2xl gap-3 rounded-3xl border p-3 shadow-lg"
                            initial={{ opacity: 0, y: 24 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: 24 }}
                            transition={{
                                type: 'spring',
                                stiffness: 420,
                                damping: 34,
                            }}
                        >
                            <FormError>
                                {save.error && message(save.error)}
                            </FormError>
                            <div className="flex items-center justify-end gap-3">
                                <p
                                    role="status"
                                    className="mr-auto pl-3 font-semibold max-sm:sr-only"
                                >
                                    {t('unsavedChanges')}
                                </p>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    disabled={save.isPending}
                                    onClick={() => {
                                        form.reset();
                                        save.reset();
                                    }}
                                >
                                    {t('cancel')}
                                </Button>
                                <MorphButton
                                    type="submit"
                                    phase={save.isPending ? 'busy' : 'idle'}
                                    busyLabel={t('saving')}
                                >
                                    {t('saveChanges')}
                                </MorphButton>
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </IdentityForm>
            <PublicPageCard />
        </Workspace>
    );
}
