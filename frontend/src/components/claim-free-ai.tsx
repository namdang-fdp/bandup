import { useMutation } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useEffect, type ReactNode } from 'react';
import { FormError } from '@/components/form-error';
import { Note } from '@/components/note';
import { MorphButton } from '@/components/ui/morph-button';
import { ApiError } from '@/lib/api/errors';
import { comeBackHere, continueWith, stayHere } from '@/lib/auth/social';
import { useClaimFreeAi } from '@/lib/billing/use-my-plan';
import { useErrorMessage } from '@/lib/hooks/use-error-message';

/** The free uses are given once for each Google account, so without one the way there is shown. */
export function ClaimFreeAi({
    title,
    children,
    onClaim,
}: {
    title: string;
    children: ReactNode;
    onClaim?: () => void;
}) {
    const t = useTranslations('practice.grading');
    const message = useErrorMessage();
    const claim = useClaimFreeAi();
    const link = useMutation({
        mutationFn: async () => {
            comeBackHere();
            await continueWith('google', true);
        },
        onError: stayHere,
    });
    const { reset } = link;
    useEffect(() => {
        // The back button can bring this page back as it was left: on the way to Google.
        const restored = (event: PageTransitionEvent) => {
            if (!event.persisted) return;
            stayHere();
            reset();
        };
        stayHere();
        window.addEventListener('pageshow', restored);
        return () => window.removeEventListener('pageshow', restored);
    }, [reset]);
    const error = link.error ?? claim.error;
    const unlinked =
        claim.error instanceof ApiError &&
        claim.error.code === 'GOOGLE_REQUIRED';
    return (
        <div className="grid justify-items-start gap-3">
            <Note title={title}>{children}</Note>
            {!!error && <FormError>{message(error)}</FormError>}
            {unlinked ? (
                <MorphButton
                    phase={link.isIdle || link.isError ? 'idle' : 'busy'}
                    busyLabel={t('linkGoogle')}
                    onClick={() => link.mutate()}
                >
                    {t('linkGoogle')}
                </MorphButton>
            ) : (
                <MorphButton
                    phase={claim.isPending ? 'busy' : 'idle'}
                    busyLabel={t('claiming')}
                    onClick={() => {
                        onClaim?.();
                        claim.mutate();
                    }}
                >
                    {t('claim')}
                </MorphButton>
            )}
        </div>
    );
}
