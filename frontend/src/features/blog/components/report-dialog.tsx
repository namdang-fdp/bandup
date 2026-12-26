import { useMutation } from '@tanstack/react-query';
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
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Textarea } from '@/components/ui/textarea';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import { report, type ReportReason } from '../api/feedback';
import { useToast } from '../hooks/use-toast';

export const reasons: ReportReason[] = [
    'SPAM',
    'OFFENSIVE',
    'WRONG',
    'COPYRIGHT',
    'PRIVATE_INFO',
    'OTHER',
];

/** Tells the reviewers what is wrong with an article or a comment. */
export function ReportDialog({
    target,
    onClose,
}: {
    target: Parameters<typeof report>[0];
    onClose: () => void;
}) {
    const t = useTranslations('blog.report');
    const message = useErrorMessage();
    const toast = useToast();
    const id = useId();
    const [reason, choose] = useState<ReportReason>();
    const [note, write] = useState('');
    const send = useMutation({
        mutationFn: () =>
            report(target, {
                reason: reason!,
                note: note.trim() || undefined,
            }),
        onSuccess: () => {
            toast.success('reported');
            onClose();
        },
    });
    return (
        <Dialog open onOpenChange={() => !send.isPending && onClose()}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>
                        {t(target.kind === 'post' ? 'post' : 'comment')}
                    </DialogTitle>
                    <DialogDescription>{t('text')}</DialogDescription>
                </DialogHeader>
                <RadioGroup
                    aria-label={t('reasonLabel')}
                    value={reason ?? ''}
                    onValueChange={(next) => choose(next as ReportReason)}
                    className="grid gap-3"
                >
                    {reasons.map((one) => (
                        <div key={one} className="flex items-center gap-3">
                            <RadioGroupItem value={one} id={`${id}-${one}`} />
                            <Label
                                htmlFor={`${id}-${one}`}
                                className="flex-1 py-1 text-base"
                            >
                                {t(`reason.${one}`)}
                            </Label>
                        </div>
                    ))}
                </RadioGroup>
                <div className="grid gap-2">
                    <Label htmlFor={`${id}-note`}>{t('note')}</Label>
                    <Textarea
                        id={`${id}-note`}
                        value={note}
                        maxLength={500}
                        rows={3}
                        onChange={({ target }) => write(target.value)}
                    />
                </div>
                <FormError>{send.error && message(send.error)}</FormError>
                <DialogFooter>
                    <MorphButton
                        disabled={!reason}
                        phase={send.isPending ? 'busy' : 'idle'}
                        busyLabel={t('sending')}
                        onClick={() => send.mutate()}
                    >
                        {t('send')}
                    </MorphButton>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
