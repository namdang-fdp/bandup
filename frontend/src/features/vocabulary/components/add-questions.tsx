import { Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { FormError } from '@/components/form-error';
import { PasteAnswer } from '@/components/paste-answer';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { MorphButton } from '@/components/ui/morph-button';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import { addQuestions, type NewIdeaQuestion } from '../api/ideas';
import { useDeckAction } from '../hooks/use-decks';
import { useToast } from '../hooks/use-toast';
import { questionPrompt, readQuestions } from '../utils/ai-prompt';

/** Questions from an AI of the reviewer's choice. Everybody sees them, so they are shown first. */
export function AddQuestions() {
    const t = useTranslations('ideas');
    const identity = useTranslations('identity');
    const message = useErrorMessage();
    const toast = useToast();
    const [open, setOpen] = useState(false);
    const [found, setFound] = useState<NewIdeaQuestion[]>();
    const add = useDeckAction(addQuestions);
    return (
        <Dialog
            open={open}
            onOpenChange={(next) => {
                if (add.isPending) return;
                setOpen(next);
                setFound(undefined);
                add.reset();
            }}
        >
            <DialogTrigger asChild>
                <Button variant="secondary">
                    <Plus />
                    {t('manage.add')}
                </Button>
            </DialogTrigger>
            <DialogContent
                closeLabel={identity('close')}
                className="sm:max-w-xl"
            >
                <DialogHeader>
                    <DialogTitle>{t('manage.add')}</DialogTitle>
                    <DialogDescription>
                        {t(found ? 'manage.look' : 'manage.text')}
                    </DialogDescription>
                </DialogHeader>
                {found ? (
                    <>
                        <ul
                            tabIndex={0}
                            aria-label={t('questions')}
                            className="focus-visible:ring-ring/50 max-h-80 divide-y overflow-y-auto rounded-xl border px-4 outline-none focus-visible:ring-[3px]"
                        >
                            {found.map((question, i) => (
                                <li key={i} className="grid gap-1 py-3">
                                    <span className="text-muted-foreground text-sm font-semibold">
                                        {t(`topic.${question.topic}`)} ·{' '}
                                        {t(`kind.${question.kind}`)}
                                    </span>
                                    <span
                                        lang="en"
                                        className="font-bold break-words"
                                    >
                                        {question.promptEn}
                                    </span>
                                    <span
                                        lang="vi"
                                        className="text-sm break-words"
                                    >
                                        {question.promptVi}
                                    </span>
                                </li>
                            ))}
                        </ul>
                        <FormError>{add.error && message(add.error)}</FormError>
                        <DialogFooter>
                            <Button
                                variant="ghost"
                                disabled={add.isPending}
                                onClick={() => {
                                    setFound(undefined);
                                    add.reset();
                                }}
                            >
                                {t('manage.back')}
                            </Button>
                            <MorphButton
                                phase={add.isPending ? 'busy' : 'idle'}
                                busyLabel={t('manage.busy')}
                                onClick={() =>
                                    add.mutate(found, {
                                        onSuccess: (added) => {
                                            toast.success(
                                                added.length === found.length
                                                    ? 'questionsAdded'
                                                    : 'questionsSkipped',
                                            );
                                            setOpen(false);
                                            setFound(undefined);
                                        },
                                    })
                                }
                            >
                                {t('manage.save', { count: found.length })}
                            </MorphButton>
                        </DialogFooter>
                    </>
                ) : (
                    <PasteAnswer
                        text={t('manage.copyText')}
                        prompt={questionPrompt}
                        read={readQuestions}
                        action={t('manage.check')}
                        onAnswer={setFound}
                    />
                )}
            </DialogContent>
        </Dialog>
    );
}
