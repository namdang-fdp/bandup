'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm, useWatch } from 'react-hook-form';
import { Bu } from '@/components/bu';
import { Logo } from '@/components/logo';
import { Button } from '@/components/ui/button';
import { MorphButton } from '@/components/ui/morph-button';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import { useAccount } from '@/lib/auth/use-account';
import { useUpdateProfile } from '../hooks/use-identity';
import { useToast } from '../hooks/use-toast';
import { profileSchema } from '../schemas/identity';
import { toUpdate, toValues } from '../utils/profile';
import { FormError } from '@/components/form-error';
import { IdentityForm } from './form-fields';
import { GoalFields } from './goal-fields';
import { LocaleSwitcher } from './locale-switcher';

/** One question right after signing up. No menu, nothing else to look at. */
export function GoalForm() {
    const t = useTranslations('identity');
    const toast = useToast();
    const { profile } = useAccount();
    const router = useRouter();
    const message = useErrorMessage();
    const save = useUpdateProfile();
    const form = useForm({
        resolver: zodResolver(profileSchema),
        defaultValues: toValues(profile),
    });
    const exam = useWatch({ control: form.control, name: 'exam' });
    return (
        <div className="flex min-h-svh flex-col">
            <header className="flex items-center justify-between px-5 py-4 lg:px-10 lg:py-6">
                <Logo />
                <LocaleSwitcher signedIn />
            </header>
            <main className="mx-auto grid w-full max-w-xl flex-1 content-center gap-8 px-5 pt-4 pb-16">
                <div className="enter flex items-center gap-3 sm:gap-4">
                    <Bu className="size-20 shrink-0 sm:size-36" />
                    <div className="bg-card relative rounded-3xl border-2 px-5 py-4">
                        <span className="bg-card absolute top-1/2 -left-2.25 size-4 -translate-y-1/2 rotate-45 border-b-2 border-l-2" />
                        <h1 className="text-xl sm:text-3xl">
                            {t('goalQuestion', { name: profile.displayName })}
                        </h1>
                        <p className="text-muted-foreground mt-2 max-sm:text-sm">
                            {t('goalHint')}
                        </p>
                    </div>
                </div>
                <IdentityForm
                    form={form}
                    className="enter grid gap-6 [--i:2]"
                    onSubmit={(values) =>
                        save.mutate(toUpdate(values), {
                            onSuccess: () => {
                                toast.success('goalSaved');
                                router.push('/account');
                            },
                        })
                    }
                >
                    <GoalFields />
                    <FormError>{save.error && message(save.error)}</FormError>
                    <div className="flex items-center justify-between gap-4 pt-2">
                        <Button variant="ghost" size="lg" asChild>
                            <Link href="/account">{t('skip')}</Link>
                        </Button>
                        <MorphButton
                            type="submit"
                            size="lg"
                            className="min-w-44"
                            disabled={!exam}
                            phase={save.isPending ? 'busy' : 'idle'}
                            busyLabel={t('saving')}
                        >
                            {t('finish')}
                        </MorphButton>
                    </div>
                </IdentityForm>
            </main>
        </div>
    );
}
