import { useTranslations } from 'next-intl';
import { FormError } from '@/components/form-error';
import {
    AlertDialog,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { MorphButton } from '@/components/ui/morph-button';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import { withdrawTest } from '../api/tests';
import { useTestAction } from '../hooks/use-tests';
import { useToast } from '../hooks/use-toast';

/** Asks the author before their test leaves the review queue. Open while there is a test. */
export function WithdrawDialog({
    test,
    onClose,
}: {
    test: { id: string; title: string } | null;
    onClose: () => void;
}) {
    const t = useTranslations('content');
    const toast = useToast();
    const message = useErrorMessage();
    const withdraw = useTestAction(withdrawTest);
    const close = () => {
        withdraw.reset();
        onClose();
    };
    return (
        <AlertDialog
            open={!!test}
            onOpenChange={(open) => !open && !withdraw.isPending && close()}
        >
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>
                        {t('mine.withdrawTitle')}
                    </AlertDialogTitle>
                    <AlertDialogDescription className="break-words">
                        {t('mine.withdrawText', { title: test?.title ?? '' })}
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <FormError>
                    {withdraw.error && message(withdraw.error)}
                </FormError>
                <AlertDialogFooter>
                    <AlertDialogCancel disabled={withdraw.isPending}>
                        {t('cancel')}
                    </AlertDialogCancel>
                    <MorphButton
                        phase={withdraw.isPending ? 'busy' : 'idle'}
                        busyLabel={t('mine.withdrawing')}
                        onClick={() =>
                            withdraw.mutate(test!.id, {
                                onSuccess: () => {
                                    toast.success('withdrawn');
                                    close();
                                },
                            })
                        }
                    >
                        {t('mine.withdraw')}
                    </MorphButton>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}
