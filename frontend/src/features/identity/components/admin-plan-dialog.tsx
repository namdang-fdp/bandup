'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useLocale, useTranslations } from 'next-intl';
import { useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { FormError } from '@/components/form-error';
import { Button } from '@/components/ui/button';
import {
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { MorphButton } from '@/components/ui/morph-button';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { useChangePlan, type UserPlan } from '@/lib/billing/admin';
import { usePlans } from '@/lib/billing/use-my-plan';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import type { Member } from '../api/admin';
import { toIsoDate } from '@/lib/dates';
import { DateField } from '@/components/date-field';
import { IdentityForm } from './form-fields';

const lifetime = { code: 'PRO_LIFETIME', name: 'Pro Lifetime' };
const schema = z.object({
    planCode: z.string().min(1),
    endsOn: z.string(),
});

function inOneMonth() {
    const date = new Date();
    const day = date.getDate();
    date.setMonth(date.getMonth() + 1);
    // 31 January plus a month is the last day of February, not 3 March.
    if (date.getDate() !== day) date.setDate(0);
    return toIsoDate(date);
}

/** Gives a plan by hand or takes it away. Lives inside an open dialog only. */
export function AdminPlanDialog({
    user,
    plan,
    onDone,
}: {
    user: Member;
    plan: UserPlan;
    onDone: (granted: boolean) => void;
}) {
    const t = useTranslations('adminBilling');
    const locale = useLocale();
    const message = useErrorMessage();
    const monthly = usePlans();
    const change = useChangePlan(user.id);
    const free = plan.planCode === 'FREE';
    const form = useForm({
        resolver: zodResolver(schema),
        defaultValues: {
            planCode: free ? lifetime.code : plan.planCode,
            endsOn: plan.endsAt
                ? toIsoDate(new Date(plan.endsAt))
                : inOneMonth(),
        },
    });
    const { planCode, endsOn } = useWatch({ control: form.control });
    const endless = planCode === lifetime.code;
    const busy = (granting: boolean) =>
        change.isPending && !!change.variables === granting;
    return (
        <>
            <DialogHeader>
                <DialogTitle>
                    {t('planOf', { user: user.displayName })}
                </DialogTitle>
                <DialogDescription>
                    {t('currentPlan', {
                        plan: free ? t('free') : plan.planName,
                    })}
                    {plan.endsAt &&
                        ` · ${t('until', { date: new Date(plan.endsAt).toLocaleDateString(locale) })}`}
                </DialogDescription>
            </DialogHeader>
            <IdentityForm
                form={form}
                onSubmit={(values) =>
                    change.mutate(
                        {
                            planCode: values.planCode,
                            // The whole chosen day in Vietnam.
                            endsAt: endless
                                ? undefined
                                : `${values.endsOn}T23:59:59+07:00`,
                        },
                        { onSuccess: () => onDone(true) },
                    )
                }
            >
                <div className="grid gap-2">
                    <Label htmlFor="plan">{t('plan')}</Label>
                    <Select
                        value={planCode}
                        onValueChange={(next) =>
                            form.setValue('planCode', next)
                        }
                    >
                        <SelectTrigger id="plan" className="w-full">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            {[...(monthly.data ?? []), lifetime].map(
                                ({ code, name }) => (
                                    <SelectItem key={code} value={code}>
                                        {name}
                                    </SelectItem>
                                ),
                            )}
                        </SelectContent>
                    </Select>
                </div>
                {!endless && <DateField name="endsOn" label={t('endsOn')} />}
                <p className="bg-warning-soft rounded-2xl px-4 py-3">
                    {t('replacesAtOnce')}
                </p>
                <FormError>
                    {(change.error && message(change.error)) ||
                        (monthly.error && message(monthly.error))}
                </FormError>
                <div className="flex flex-wrap justify-between gap-3">
                    {!free && (
                        <Button
                            type="button"
                            variant="outline"
                            className="text-destructive"
                            aria-busy={busy(false)}
                            disabled={change.isPending}
                            onClick={() =>
                                change.mutate(null, {
                                    onSuccess: () => onDone(false),
                                })
                            }
                        >
                            {t('takeAway')}
                        </Button>
                    )}
                    <MorphButton
                        type="submit"
                        className="ml-auto"
                        phase={busy(true) ? 'busy' : 'idle'}
                        busyLabel={t('saving')}
                        disabled={change.isPending || (!endless && !endsOn)}
                    >
                        {t('grant')}
                    </MorphButton>
                </div>
            </IdentityForm>
        </>
    );
}
