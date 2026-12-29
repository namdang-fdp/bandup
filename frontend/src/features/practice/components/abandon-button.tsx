import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { FormError } from '@/components/form-error';
import {
    AlertDialog,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { MorphButton } from '@/components/ui/morph-button';
import { useAccount } from '@/lib/auth/use-account';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import { abandonAttempt, type AttemptSummary } from '../api/attempts';
import { abandonExam } from '../api/mock-exams';
import { attemptKey, attemptsKey } from '../hooks/use-attempts';
import { examKey, runningKey } from '../hooks/use-mock-exam';
import { pendingAnswers } from '../utils/pending-answers';

/** Gives an open attempt up, after asking. */
export function AbandonButton({
    attempt: { id, testTitle, mode },
}: {
    attempt: Pick<AttemptSummary, 'id' | 'testTitle' | 'mode'>;
}) {
    const t = useTranslations('practice.abandon');
    const content = useTranslations('content');
    const message = useErrorMessage();
    const { session } = useAccount();
    const queries = useQueryClient();
    const [open, setOpen] = useState(false);
    const abandon = useMutation({
        mutationFn: async () => {
            await (mode === 'MOCK_EXAM' ? abandonExam : abandonAttempt)(id);
        },
        onSuccess: () => {
            pendingAnswers(session.id, id).clear();
            setOpen(false);
            for (const queryKey of [attemptKey(id), examKey(id), runningKey])
                void queries.invalidateQueries({ queryKey });
            return queries.invalidateQueries({ queryKey: attemptsKey });
        },
    });
    return (
        <AlertDialog
            open={open}
            onOpenChange={(next) => {
                if (abandon.isPending) return;
                abandon.reset();
                setOpen(next);
            }}
        >
            <AlertDialogTrigger asChild>
                <Button variant="ghost">{t('open')}</Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>{t('title')}</AlertDialogTitle>
                    <AlertDialogDescription className="break-words">
                        {t('text', { title: testTitle ?? '' })}
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <FormError>{abandon.error && message(abandon.error)}</FormError>
                <AlertDialogFooter>
                    <AlertDialogCancel disabled={abandon.isPending}>
                        {content('cancel')}
                    </AlertDialogCancel>
                    <MorphButton
                        variant="destructive"
                        phase={abandon.isPending ? 'busy' : 'idle'}
                        busyLabel={t('busy')}
                        onClick={() => abandon.mutate()}
                    >
                        {t('confirm')}
                    </MorphButton>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}
