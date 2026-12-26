import { useMutation } from '@tanstack/react-query';
import { MessageSquareWarning } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useRef, useState } from 'react';
import { FormError } from '@/components/form-error';
import { Segments } from '@/components/segments';
import { Button } from '@/components/ui/button';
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
import { reportTest, type FlagReason } from '../api/attempts';
import { useToast } from '../hooks/use-toast';

/** What a report starts from: one question, or without one the whole test. */
export type About = { question?: { id: string; label: string } };

const reasons: FlagReason[] = [
    'WRONG_ANSWER',
    'TYPO',
    'BROKEN_MEDIA',
    'COPYRIGHT',
    'INAPPROPRIATE',
];

/**
 * Tells reviewers what is wrong with a test. Open while there is something to report. Keep it
 * outside of the questions: React passes its events on to them, and typing here is no answer.
 */
export function ReportDialog({
    attemptId,
    about,
    submitted,
    onClose,
}: {
    attemptId: string;
    about: About | null;
    /** A wrong answer can only be reported once the right one is known. */
    submitted: boolean;
    onClose: () => void;
}) {
    const t = useTranslations('practice');
    const opener = useRef<HTMLElement>(null);
    const [busy, setBusy] = useState(false);
    return (
        <Dialog
            open={!!about}
            onOpenChange={(open) => !open && !busy && onClose()}
        >
            <DialogContent
                closeLabel={t('attempt.close')}
                // Radix only knows the way back to a trigger, and this has none.
                onOpenAutoFocus={() => {
                    opener.current = document.activeElement as HTMLElement;
                }}
                onCloseAutoFocus={(event) => {
                    event.preventDefault();
                    opener.current?.focus();
                }}
            >
                <DialogHeader>
                    <DialogTitle>{t('report.title')}</DialogTitle>
                    <DialogDescription>{t('report.text')}</DialogDescription>
                </DialogHeader>
                {about && (
                    <ReportForm
                        {...{ attemptId, about, submitted, onClose }}
                        onBusy={setBusy}
                    />
                )}
            </DialogContent>
        </Dialog>
    );
}

function ReportForm({
    attemptId,
    about: { question },
    submitted,
    onClose,
    onBusy,
}: {
    attemptId: string;
    about: About;
    submitted: boolean;
    onClose: () => void;
    onBusy: (busy: boolean) => void;
}) {
    const t = useTranslations('practice.report');
    const message = useErrorMessage();
    const toast = useToast();
    const field = useId();
    const [scope, setScope] = useState<'question' | 'test'>(
        question ? 'question' : 'test',
    );
    const [picked, pick] = useState<FlagReason>();
    const [note, setNote] = useState('');
    const [missing, setMissing] = useState(false);
    const one = scope === 'question';
    const offered = reasons.filter(
        (reason) => reason !== 'WRONG_ANSWER' || (submitted && one),
    );
    const reason = offered.find((item) => item === picked);
    const report = useMutation({
        mutationFn: (reason: FlagReason) =>
            reportTest(attemptId, {
                questionId: one ? question!.id : undefined,
                reason,
                note: note.trim() || undefined,
            }),
        // Offline it has to say so, instead of waiting without a word.
        networkMode: 'always',
        onMutate: () => onBusy(true),
        onSettled: () => onBusy(false),
        onSuccess: () => {
            toast.success('reported');
            onClose();
        },
    });
    return (
        <form
            noValidate
            className="grid min-w-0 gap-5"
            onSubmit={(event) => {
                event.preventDefault();
                setMissing(!reason);
                if (reason && !report.isPending) report.mutate(reason);
            }}
        >
            {question && (
                <Segments
                    label={t('about')}
                    value={scope}
                    onChange={setScope}
                    items={[
                        {
                            value: 'question',
                            text: t('question', { label: question.label }),
                        },
                        { value: 'test', text: t('test') },
                    ]}
                />
            )}
            <div className="grid gap-1">
                <p id={`${field}-reason`} className="font-extrabold">
                    {t('reason')}
                </p>
                <RadioGroup
                    value={reason ?? ''}
                    onValueChange={(next) => {
                        pick(next as FlagReason);
                        setMissing(false);
                    }}
                    aria-labelledby={`${field}-reason`}
                    aria-describedby={missing ? `${field}-missing` : undefined}
                    aria-invalid={missing}
                    className="gap-0"
                >
                    {offered.map((item) => (
                        <Label
                            key={item}
                            className="min-h-11 cursor-pointer gap-3 text-base font-semibold"
                        >
                            <RadioGroupItem value={item} className="size-5" />
                            {t(`reasons.${item}`)}
                        </Label>
                    ))}
                </RadioGroup>
                {missing && (
                    <p
                        id={`${field}-missing`}
                        role="alert"
                        className="text-destructive text-sm font-semibold"
                    >
                        {t('missing')}
                    </p>
                )}
                {one && !submitted && (
                    <p className="text-muted-foreground text-sm font-semibold">
                        {t('later')}
                    </p>
                )}
            </div>
            <div className="grid gap-2">
                <Label htmlFor={field}>{t('note')}</Label>
                <Textarea
                    id={field}
                    value={note}
                    maxLength={500}
                    aria-describedby={`${field}-hint`}
                    className="max-h-[30dvh] min-h-20"
                    onChange={({ target }) => setNote(target.value)}
                />
                <p
                    id={`${field}-hint`}
                    className="text-muted-foreground text-sm font-semibold"
                >
                    {t('noteHint')}
                </p>
            </div>
            <FormError>{report.error && message(report.error)}</FormError>
            <MorphButton
                type="submit"
                className="justify-self-end"
                phase={report.isPending ? 'busy' : 'idle'}
                busyLabel={t('sending')}
            >
                {t('send')}
            </MorphButton>
        </form>
    );
}

/** Next to a question. */
export function ReportQuestion({
    label,
    onReport,
}: {
    label: string;
    onReport: () => void;
}) {
    const name = useTranslations('practice.report')('one', { label });
    return (
        <Button
            variant="ghost"
            size="icon"
            aria-label={name}
            title={name}
            onClick={onReport}
            className="text-muted-foreground shrink-0"
        >
            <MessageSquareWarning aria-hidden="true" />
        </Button>
    );
}
