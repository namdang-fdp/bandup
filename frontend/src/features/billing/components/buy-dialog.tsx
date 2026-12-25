import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { FormError } from '@/components/form-error';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { MorphButton } from '@/components/ui/morph-button';
import { Skeleton } from '@/components/ui/skeleton';
import type { components } from '@/lib/api/schema';
import { shownFeatures } from '@/lib/billing/features';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import { useBuy, usePreview, type Plan } from '../api/billing';
import { usePlanText } from './use-plan-text';

const bold = (words: ReactNode) => <strong>{words}</strong>;

/** What is about to happen, before the buyer leaves for payOS. */
export function BuyDialog({
    plan,
    mine,
    onClose,
}: {
    plan: Plan;
    mine: components['schemas']['MyPlanResponse'];
    onClose: () => void;
}) {
    const t = useTranslations('billing.buy');
    const text = usePlanText();
    const message = useErrorMessage();
    const preview = usePreview(plan.code);
    const buy = useBuy();
    const [agreed, setAgreed] = useState(false);
    // There is no DialogTrigger, so Radix does not know where the focus goes back to.
    const [opener] = useState(() => document.activeElement as HTMLElement);
    const id = useId();
    const { reset } = buy;
    // The button only turns busy at the next render, and a second press can come before it.
    const sent = useRef(false);
    useEffect(() => {
        // The back button can bring this page back as it was left: on the way to payOS.
        const restored = (event: PageTransitionEvent) => {
            if (!event.persisted) return;
            sent.current = false;
            reset();
        };
        window.addEventListener('pageshow', restored);
        return () => window.removeEventListener('pageshow', restored);
    }, [reset]);
    // Until the browser is gone, so that a second press asks for nothing.
    const busy = buy.isPending || buy.isSuccess;
    const data = preview.data;
    const lost = data ? shownFeatures(data.lostUses) : [];
    const error = buy.error ?? preview.error;
    return (
        <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
            <DialogContent
                closeLabel={t('close')}
                onCloseAutoFocus={(event) => {
                    event.preventDefault();
                    opener.focus();
                }}
            >
                <DialogHeader>
                    <DialogTitle>
                        {t(
                            plan.code === mine.planCode
                                ? 'renewTitle'
                                : mine.planCode === 'FREE'
                                  ? 'buyTitle'
                                  : 'upgradeTitle',
                            {
                                plan: plan.name,
                                price: data?.priceVnd ?? plan.priceVnd,
                            },
                        )}
                    </DialogTitle>
                    <DialogDescription className="text-foreground">
                        {data &&
                            t.rich(
                                !data.daysLeft
                                    ? 'end'
                                    : data.daysKept === data.daysLeft
                                      ? 'endKept'
                                      : 'endConverted',
                                {
                                    b: bold,
                                    date: text.date(data.endsAt),
                                    days: data.daysLeft,
                                    kept: data.daysKept,
                                    plan: mine.planName,
                                },
                            )}
                    </DialogDescription>
                </DialogHeader>
                {preview.isPending && (
                    <Skeleton
                        aria-busy
                        aria-label={t('loading')}
                        className="h-20 rounded-2xl"
                    />
                )}
                {lost.length > 0 && (
                    <div className="bg-warning-soft grid gap-3 rounded-2xl p-4">
                        <p>
                            <strong>
                                {t('lost', {
                                    uses: text.uses(lost, ({ left }) => left),
                                })}
                            </strong>{' '}
                            {t('noCarry')}
                        </p>
                        <div className="flex items-center gap-3">
                            <Checkbox
                                id={id}
                                className="bg-card size-5"
                                checked={agreed}
                                onCheckedChange={(value) =>
                                    setAgreed(value === true)
                                }
                            />
                            <label htmlFor={id} className="py-2 font-bold">
                                {t('agree')}
                            </label>
                        </div>
                    </div>
                )}
                <p className="text-muted-foreground text-sm">
                    {t('once')}{' '}
                    <Link
                        href="/purchase-policy"
                        target="_blank"
                        prefetch={false}
                        className="text-brand-text font-bold underline"
                    >
                        {t('policy')}
                    </Link>
                </p>
                {!!error && <FormError>{message(error)}</FormError>}
                <DialogFooter className="sm:justify-between">
                    <Button
                        variant="secondary"
                        disabled={busy}
                        onClick={onClose}
                    >
                        {t('later')}
                    </Button>
                    <MorphButton
                        phase={busy ? 'busy' : 'idle'}
                        busyLabel={t('paying')}
                        disabled={!data || (lost.length > 0 && !agreed)}
                        onClick={() => {
                            if (sent.current) return;
                            sent.current = true;
                            buy.mutate(plan.code, {
                                onError: () => (sent.current = false),
                            });
                        }}
                    >
                        {t('pay')}
                    </MorphButton>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
