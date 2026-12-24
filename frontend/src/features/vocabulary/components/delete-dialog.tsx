import type { UseMutationResult } from '@tanstack/react-query';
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

/** Asks before a deck or a card goes for good. Mounted only while it is open. */
export function DeleteDialog({
    title,
    text,
    action,
    onConfirm,
    onClose,
}: {
    title: string;
    text: string;
    action: Pick<
        UseMutationResult<unknown, Error, never>,
        'isPending' | 'isSuccess' | 'error'
    >;
    onConfirm: () => void;
    onClose: () => void;
}) {
    const t = useTranslations('vocabulary.delete');
    const content = useTranslations('content');
    const message = useErrorMessage();
    const busy = action.isPending || action.isSuccess;
    return (
        <AlertDialog open onOpenChange={() => !busy && onClose()}>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>{title}</AlertDialogTitle>
                    <AlertDialogDescription className="break-words">
                        {text}
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <FormError>{action.error && message(action.error)}</FormError>
                <AlertDialogFooter>
                    <AlertDialogCancel disabled={busy}>
                        {content('cancel')}
                    </AlertDialogCancel>
                    <MorphButton
                        variant="destructive"
                        phase={busy ? 'busy' : 'idle'}
                        busyLabel={t('busy')}
                        onClick={onConfirm}
                    >
                        {t('confirm')}
                    </MorphButton>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}
