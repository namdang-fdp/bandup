'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { FormError } from '@/components/form-error';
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
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { MorphButton } from '@/components/ui/morph-button';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { site } from '@/config/site';
import { useAccount } from '@/lib/auth/use-account';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import {
    useUpdatePublicPage,
    useUpdateVisibility,
} from '../hooks/use-identity';
import { useToast } from '../hooks/use-toast';
import { publicPageSchema } from '../schemas/identity';
import { toHandle } from '../utils/handle';
import { FieldError, IdentityForm } from './form-fields';

/** Whether others see the learner, under which address and with which introduction. */
export function PublicPageCard() {
    const t = useTranslations('identity.publicPage');
    const common = useTranslations('identity');
    const locale = useLocale();
    const toast = useToast();
    const message = useErrorMessage();
    const { profile } = useAccount();
    const save = useUpdatePublicPage();
    const show = useUpdateVisibility();
    const form = useForm({
        resolver: zodResolver(publicPageSchema),
        defaultValues: {
            handle: profile.handle ?? toHandle(profile.displayName),
            bio: profile.bio ?? '',
        },
    });
    const { isDirty } = form.formState;
    const until = profile.handleChangeableAt;
    // The choice shows at once; the profile follows when the server agreed.
    const visible = show.isPending ? show.variables : profile.visible;

    return (
        <Card className="enter max-w-2xl [--i:1]">
            <CardHeader>
                <CardTitle>
                    <h2 className="text-2xl">{t('card')}</h2>
                </CardTitle>
                <CardDescription>{t('cardText')}</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-6">
                <div className="grid gap-2">
                    <div className="flex items-center justify-between gap-4">
                        <Label htmlFor="visible" className="text-base">
                            {t('visible')}
                        </Label>
                        {/* Saved at once: whoever hides and leaves must not stay visible. */}
                        <Switch
                            id="visible"
                            aria-describedby="visible-text"
                            checked={visible}
                            disabled={!profile.handle}
                            aria-busy={show.isPending}
                            onCheckedChange={(next) =>
                                show.mutate(next, {
                                    onSuccess: () =>
                                        toast.success(
                                            next ? 'pageShown' : 'pageHidden',
                                        ),
                                })
                            }
                        />
                    </div>
                    <div
                        id="visible-text"
                        className="text-muted-foreground grid gap-2 text-sm"
                    >
                        {!profile.handle && (
                            <p className="text-foreground font-semibold">
                                {t('needsHandle')}
                            </p>
                        )}
                        <p>{t('whatShows')}</p>
                        <p>{t('under16')}</p>
                    </div>
                    <FormError>{show.error && message(show.error)}</FormError>
                </div>
                <IdentityForm
                    form={form}
                    className="grid gap-6"
                    onSubmit={(values) =>
                        save.mutate(values, {
                            onSuccess: (next) => {
                                form.reset({
                                    handle: next.handle ?? '',
                                    bio: next.bio ?? '',
                                });
                                toast.success('profileSaved');
                            },
                        })
                    }
                >
                    <FormField
                        control={form.control}
                        name="handle"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>{t('handle')}</FormLabel>
                                <FormControl>
                                    <Input
                                        {...field}
                                        disabled={!!until}
                                        placeholder={t('handleExample')}
                                        autoComplete="off"
                                        autoCapitalize="none"
                                        spellCheck={false}
                                        maxLength={30}
                                    />
                                </FormControl>
                                <FormDescription className="break-words">
                                    {new URL(site.url).host}/u/
                                    <b>
                                        {field.value.trim().toLowerCase() ||
                                            '…'}
                                    </b>
                                    <br />
                                    {until
                                        ? t('handleLocked', {
                                              date: new Date(
                                                  until,
                                              ).toLocaleDateString(locale, {
                                                  dateStyle: 'long',
                                              }),
                                          })
                                        : t('handleText')}
                                </FormDescription>
                                <FieldError />
                            </FormItem>
                        )}
                    />
                    <FormField
                        control={form.control}
                        name="bio"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>{t('bio')}</FormLabel>
                                <FormControl>
                                    <Textarea
                                        {...field}
                                        placeholder={t('bioExample')}
                                        maxLength={160}
                                    />
                                </FormControl>
                                <FormDescription>
                                    {t('bioText', {
                                        left: 160 - field.value.length,
                                    })}
                                </FormDescription>
                                <FieldError />
                            </FormItem>
                        )}
                    />
                    <FormError>{save.error && message(save.error)}</FormError>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <MorphButton
                            type="submit"
                            // The suggested address is not saved yet, though nobody typed it.
                            disabled={!!profile.handle && !isDirty}
                            phase={save.isPending ? 'busy' : 'idle'}
                            busyLabel={common('saving')}
                        >
                            {t('save')}
                        </MorphButton>
                        {profile.visible && (
                            <Button variant="link" asChild>
                                <Link href={`/u/${profile.handle}`}>
                                    {t('open')}
                                </Link>
                            </Button>
                        )}
                    </div>
                </IdentityForm>
            </CardContent>
        </Card>
    );
}
