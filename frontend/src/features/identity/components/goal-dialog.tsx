'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { useForm, useWatch } from 'react-hook-form';
import { FormError } from '@/components/form-error';
import { Button } from '@/components/ui/button';
import {
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { MorphButton } from '@/components/ui/morph-button';
import { useAccount } from '@/lib/auth/use-account';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import { useUpdateProfile } from '../hooks/use-identity';
import { useToast } from '../hooks/use-toast';
import { profileSchema } from '../schemas/identity';
import { toUpdate, toValues } from '../utils/profile';
import { IdentityForm } from './form-fields';
import { GoalFields } from './goal-fields';

/** Lives inside an open dialog only, so it always starts from the saved goal. */
export function GoalDialog({ onDone }: { onDone: () => void }) {
    const t = useTranslations('identity');
    const toast = useToast();
    const { profile } = useAccount();
    const message = useErrorMessage();
    const save = useUpdateProfile();
    const form = useForm({
        resolver: zodResolver(profileSchema),
        defaultValues: toValues(profile),
    });
    const exam = useWatch({ control: form.control, name: 'exam' });
    const update = (values: Parameters<typeof toUpdate>[0]) =>
        save.mutate(toUpdate(values), {
            onSuccess: () => {
                toast.success('profileSaved');
                onDone();
            },
        });
    return (
        <>
            <DialogHeader>
                <DialogTitle>
                    {t(profile.targetExam ? 'changeGoal' : 'setGoal')}
                </DialogTitle>
                <DialogDescription>{t('studyGoalText')}</DialogDescription>
            </DialogHeader>
            <IdentityForm form={form} onSubmit={update}>
                <GoalFields />
                {profile.targetExam && exam && exam !== profile.targetExam && (
                    <p
                        role="status"
                        className="bg-info-soft text-info rounded-2xl px-4 py-3 text-sm font-semibold"
                    >
                        {t('examChange', { exam })}
                    </p>
                )}
                <FormError>{save.error && message(save.error)}</FormError>
                <div className="flex flex-wrap items-center justify-between gap-3">
                    {profile.targetExam ? (
                        <Button
                            type="button"
                            variant="link"
                            className="h-auto px-0"
                            disabled={save.isPending}
                            onClick={() =>
                                update({
                                    ...toValues(profile),
                                    exam: '',
                                    level: '',
                                    date: '',
                                })
                            }
                        >
                            {t('clearGoal')}
                        </Button>
                    ) : (
                        <span />
                    )}
                    <MorphButton
                        type="submit"
                        disabled={!exam || !form.formState.isDirty}
                        phase={save.isPending ? 'busy' : 'idle'}
                        busyLabel={t('saving')}
                    >
                        {t('saveChanges')}
                    </MorphButton>
                </div>
            </IdentityForm>
        </>
    );
}
