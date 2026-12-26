import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import { FormError } from '@/components/form-error';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { MorphButton } from '@/components/ui/morph-button';
import { Textarea } from '@/components/ui/textarea';
import { useErrorMessage } from '@/lib/hooks/use-error-message';

/** Asks a reviewer for the reason, which the author will read. */
export function NoteDialog({
    kind,
    busy,
    error,
    onSend,
    onClose,
}: {
    kind: 'return' | 'remove';
    busy: boolean;
    error: unknown;
    onSend: (note: string) => void;
    onClose: () => void;
}) {
    const t = useTranslations('blog.review');
    const message = useErrorMessage();
    const id = useId();
    const [note, write] = useState('');
    return (
        <Dialog open onOpenChange={() => !busy && onClose()}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>{t(`${kind}Title`)}</DialogTitle>
                    <DialogDescription>{t(`${kind}Text`)}</DialogDescription>
                </DialogHeader>
                <div className="grid gap-2">
                    <Label htmlFor={id}>{t('note')}</Label>
                    <Textarea
                        id={id}
                        value={note}
                        rows={4}
                        maxLength={1000}
                        onChange={({ target }) => write(target.value)}
                    />
                </div>
                <FormError>{!!error && message(error)}</FormError>
                <DialogFooter>
                    <MorphButton
                        variant={kind === 'remove' ? 'destructive' : 'default'}
                        disabled={!note.trim()}
                        phase={busy ? 'busy' : 'idle'}
                        busyLabel={t('sending')}
                        onClick={() => onSend(note.trim())}
                    >
                        {t(kind)}
                    </MorphButton>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
