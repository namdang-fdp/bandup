'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Check, Circle, X } from 'lucide-react';
import { useFormatter, useNow, useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { FormError } from '@/components/form-error';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { MorphButton } from '@/components/ui/morph-button';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import { cn } from '@/lib/utils';
import type { Erasure } from '../api/admin';
import {
    useCancelErasure,
    useErasure,
    useRetryErasure,
} from '../hooks/use-admin';
import { useAuthAction } from '../hooks/use-auth-action';
import { useToast } from '../hooks/use-toast';
import { codeSchema } from '../schemas/identity';
import { CodeField, IdentityForm } from './form-fields';

/** How far the deletion of an account is. Nothing when nobody ordered one. */
export function AccountErasure({ userId }: { userId: string }) {
    const { data } = useErasure(userId);
    return data ? <Progress userId={userId} erasure={data} /> : null;
}

function Progress({ userId, erasure }: { userId: string; erasure: Erasure }) {
    const t = useTranslations('identity.erasure');
    const identity = useTranslations('identity');
    const format = useFormatter();
    const now = useNow({ updateInterval: 30_000 });
    const toast = useToast();
    const message = useErrorMessage();
    const retry = useRetryErasure(userId);
    const [cancelling, setCancelling] = useState(false);
    const { status, startsAt, finishedAt, orderedAt, steps } = erasure;
    const time = (value: string) =>
        format.dateTime(new Date(value), {
            dateStyle: 'medium',
            timeStyle: 'short',
        });
    const cancellable = status === 'WAITING' && now < new Date(startsAt);
    const running = status === 'RUNNING' || status === 'FAILED';
    return (
        <Card
            className="gap-4 p-5 md:p-6"
            role="region"
            aria-label={t('title')}
        >
            <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
                <div className="grid min-w-0 flex-1 basis-60 gap-1">
                    <h2 className="text-xl">{t(`status.${status}`)}</h2>
                    <p className="text-muted-foreground font-medium">
                        {[
                            t('orderedAt', { time: time(orderedAt) }),
                            status === 'WAITING' &&
                                t('startsAt', { time: time(startsAt) }),
                            finishedAt &&
                                t('finishedAt', { time: time(finishedAt) }),
                        ]
                            .filter(Boolean)
                            .join(' · ')}
                    </p>
                </div>
                {cancellable && (
                    <Button
                        variant="outline"
                        onClick={() => setCancelling(true)}
                    >
                        {t('cancel')}
                    </Button>
                )}
                {status === 'FAILED' && (
                    <MorphButton
                        phase={retry.isPending ? 'busy' : 'idle'}
                        busyLabel={identity('working')}
                        onClick={() =>
                            retry.mutate(undefined, {
                                onSuccess: () =>
                                    toast.success('erasureRetried'),
                            })
                        }
                    >
                        {t('retry')}
                    </MorphButton>
                )}
            </div>
            <FormError>{retry.error && message(retry.error)}</FormError>
            {running && (
                <ol className="grid gap-x-6 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
                    {steps.map((step) => (
                        <Step key={step.part} {...step} />
                    ))}
                </ol>
            )}
            <Dialog open={cancelling} onOpenChange={setCancelling}>
                <DialogContent closeLabel={identity('close')}>
                    <CancelForm
                        userId={userId}
                        onDone={() => {
                            toast.success('erasureCancelled');
                            setCancelling(false);
                        }}
                    />
                </DialogContent>
            </Dialog>
        </Card>
    );
}

const looks = {
    WAITING: { icon: Circle, color: 'text-muted-foreground' },
    DONE: { icon: Check, color: 'text-success' },
    FAILED: { icon: X, color: 'text-destructive' },
};

function Step({ part, state, error }: Erasure['steps'][number]) {
    const t = useTranslations('identity.erasure');
    const { icon: Icon, color } = looks[state];
    return (
        <li className="flex min-w-0 items-start gap-2 font-semibold">
            <Icon
                aria-hidden="true"
                className={cn('mt-0.5 size-5 shrink-0', color)}
            />
            <span className="min-w-0 break-words">
                {t.has(`part.${part}` as 'part.room')
                    ? t(`part.${part}` as 'part.room')
                    : part}
                <span className="sr-only">: {t(`state.${state}`)}</span>
                {error && (
                    <code className="text-destructive block text-sm">
                        {error}
                    </code>
                )}
            </span>
        </li>
    );
}

function CancelForm({
    userId,
    onDone,
}: {
    userId: string;
    onDone: () => void;
}) {
    const t = useTranslations('identity');
    const form = useForm({
        resolver: zodResolver(codeSchema),
        defaultValues: { code: '' },
    });
    const request = useAuthAction(useCancelErasure(userId), {
        onSuccess: onDone,
        onError: () => form.resetField('code'),
    });
    return (
        <>
            <DialogHeader>
                <DialogTitle>{t('erasure.cancel')}</DialogTitle>
                <DialogDescription>{t('erasure.cancelText')}</DialogDescription>
            </DialogHeader>
            <IdentityForm form={form} onSubmit={request.run}>
                <div className="grid gap-2">
                    <CodeField
                        autoFocus
                        onComplete={() => form.handleSubmit(request.run)()}
                    />
                    <p className="text-muted-foreground text-sm">
                        {t('yourCodeHint')}
                    </p>
                </div>
                <FormError>{request.message}</FormError>
                <MorphButton
                    type="submit"
                    className="w-full"
                    phase={request.phase}
                    disabled={request.limited}
                    busyLabel={t('working')}
                >
                    {t('erasure.cancel')}
                </MorphButton>
            </IdentityForm>
        </>
    );
}
