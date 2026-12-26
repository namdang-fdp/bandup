import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { FormError } from '@/components/form-error';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { MorphButton } from '@/components/ui/morph-button';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Textarea } from '@/components/ui/textarea';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import { reasons, type ReportReason } from '../api/reports';
import { useReport } from '../hooks/use-report';

/** The room itself, a person in it, or one message of theirs. */
export type ReportTarget = {
    name: string;
    userId?: string;
    messageId?: string;
};

const longest = 500;

/** Tells administrators. Lives only while it is open. */
export function ReportDialog({
    roomId,
    target: { name, userId, messageId },
    returnTo,
    onClose,
}: {
    roomId: string;
    target: ReportTarget;
    /** The id of the button that opened it. */
    returnTo?: string;
    onClose: () => void;
}) {
    const t = useTranslations('room.report');
    const message = useErrorMessage();
    const report = useReport(roomId);
    const [reason, choose] = useState<ReportReason | null>(null);
    const [note, type] = useState('');
    const kind = messageId ? 'message' : userId ? 'person' : 'room';
    return (
        <Dialog open onOpenChange={onClose}>
            <DialogContent
                closeLabel={t('close')}
                onCloseAutoFocus={(event) => {
                    const opener =
                        returnTo && document.getElementById(returnTo);
                    if (!opener) return;
                    event.preventDefault();
                    opener.focus();
                }}
            >
                <DialogHeader>
                    <DialogTitle className="break-words">
                        {t(`${kind}.title`, { name })}
                    </DialogTitle>
                    <DialogDescription>{t(`${kind}.text`)}</DialogDescription>
                </DialogHeader>
                <form
                    className="grid gap-5"
                    onSubmit={(event) => {
                        event.preventDefault();
                        if (!reason) return;
                        report.mutate(
                            {
                                userId: messageId ? null : (userId ?? null),
                                messageId: messageId ?? null,
                                reason,
                                note: note.trim() || null,
                            },
                            { onSuccess: onClose },
                        );
                    }}
                >
                    <RadioGroup
                        aria-label={t('reason')}
                        value={reason ?? ''}
                        onValueChange={(next) => choose(next as ReportReason)}
                        className="gap-1"
                    >
                        {reasons.map((one) => (
                            <label
                                key={one}
                                className="hover:bg-accent has-data-[state=checked]:bg-accent flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-3 py-2 font-semibold"
                            >
                                <RadioGroupItem value={one} />
                                {t(`reasons.${one}`)}
                            </label>
                        ))}
                    </RadioGroup>
                    <div className="grid gap-2">
                        <Label htmlFor="report-note">{t('note')}</Label>
                        <Textarea
                            id="report-note"
                            value={note}
                            maxLength={longest}
                            placeholder={t('noteExample')}
                            onChange={({ target }) => type(target.value)}
                        />
                    </div>
                    <FormError>
                        {report.error && message(report.error)}
                    </FormError>
                    <MorphButton
                        type="submit"
                        className="justify-self-end"
                        disabled={!reason}
                        phase={report.isPending ? 'busy' : 'idle'}
                        busyLabel={t('sending')}
                    >
                        {t('send')}
                    </MorphButton>
                </form>
            </DialogContent>
        </Dialog>
    );
}
