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
import { reportDeck, type ReportDeck as Report } from '../api/deck-reviews';
import { useDeckAction } from '../hooks/use-decks';
import { useToast } from '../hooks/use-toast';

const reasons: Report['reason'][] = [
    'WRONG_MEANING',
    'TYPO',
    'COPYRIGHT',
    'INAPPROPRIATE',
];

/** Tells the reviewers what is wrong with a shared deck. */
export function ReportDeck({
    id,
    onClose,
}: {
    id: string;
    onClose: () => void;
}) {
    const t = useTranslations('vocabulary.report');
    const identity = useTranslations('identity');
    const message = useErrorMessage();
    const toast = useToast();
    const field = useId();
    const [reason, choose] = useState<Report['reason']>();
    const [note, write] = useState('');
    const send = useDeckAction((body: Report) => reportDeck(id, body));
    return (
        <Dialog open onOpenChange={() => !send.isPending && onClose()}>
            <DialogContent closeLabel={identity('close')}>
                <DialogHeader>
                    <DialogTitle>{t('title')}</DialogTitle>
                    <DialogDescription>{t('text')}</DialogDescription>
                </DialogHeader>
                <RadioGroup
                    aria-label={t('reasonLabel')}
                    value={reason ?? ''}
                    onValueChange={(next) => choose(next as Report['reason'])}
                    className="grid gap-3"
                >
                    {reasons.map((one) => (
                        <div key={one} className="flex items-center gap-3">
                            <RadioGroupItem
                                value={one}
                                id={`${field}-${one}`}
                            />
                            <Label
                                htmlFor={`${field}-${one}`}
                                className="flex-1 py-1 text-base"
                            >
                                {t(`reason.${one}`)}
                            </Label>
                        </div>
                    ))}
                </RadioGroup>
                <div className="grid gap-2">
                    <Label htmlFor={`${field}-note`}>{t('note')}</Label>
                    <Textarea
                        id={`${field}-note`}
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
                        onClick={() =>
                            send.mutate(
                                {
                                    reason: reason!,
                                    note: note.trim() || undefined,
                                },
                                {
                                    onSuccess: () => {
                                        toast.success('deckReported');
                                        onClose();
                                    },
                                },
                            )
                        }
                    >
                        {t('send')}
                    </MorphButton>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
