import { useTranslations } from 'next-intl';
import { FormError } from '@/components/form-error';
import { MorphButton } from '@/components/ui/morph-button';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import type { Attempt } from '../api/attempts';
import { useAttempt } from '../hooks/use-attempts';
import { useRetake } from '../hooks/use-retake';

/** Takes the same parts again, with as much time as before. */
export function RetakeButton({ id, label }: { id: string; label: string }) {
    const { data } = useAttempt(id);
    // A placement test is taken once, and as practice it would say nothing new. A mock exam is
    // started from its lobby.
    if (!data || data.mode !== 'PRACTICE') return null;
    return <Retake attempt={data} label={label} />;
}

function Retake({ attempt, label }: { attempt: Attempt; label: string }) {
    const t = useTranslations('practice.start');
    const message = useErrorMessage();
    const { retake, isPending, isSuccess, error } = useRetake(attempt);
    return (
        <>
            <MorphButton
                variant="outline"
                phase={isPending || isSuccess ? 'busy' : 'idle'}
                busyLabel={t('starting')}
                onClick={retake}
            >
                {label}
            </MorphButton>
            {error && (
                <div className="w-full">
                    <FormError>{message(error)}</FormError>
                </div>
            )}
        </>
    );
}
