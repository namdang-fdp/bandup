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
    title,
    text,
    label,
    confirm,
    sending,
    destructive,
    busy,
    error,
    onSend,
    onClose,
}: {
    title: string;
    text: string;
    /** Of the field. */
    label: string;
    confirm: string;
    sending: string;
    destructive?: boolean;
    busy: boolean;
    error: unknown;
    onSend: (note: string) => void;
    onClose: () => void;
}) {
    const message = useErrorMessage();
    const id = useId();
    const [note, write] = useState('');
    return (
        <Dialog open onOpenChange={() => !busy && onClose()}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>{title}</DialogTitle>
                    <DialogDescription>{text}</DialogDescription>
                </DialogHeader>
                <div className="grid gap-2">
                    <Label htmlFor={id}>{label}</Label>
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
                        variant={destructive ? 'destructive' : 'default'}
                        disabled={!note.trim()}
                        phase={busy ? 'busy' : 'idle'}
                        busyLabel={sending}
                        onClick={() => onSend(note.trim())}
                    >
                        {confirm}
                    </MorphButton>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
