import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useExamText } from '@/components/exam/exam-labels';
import { FormError } from '@/components/form-error';
import { ListState } from '@/components/list-state';
import { Segments } from '@/components/segments';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import {
    linkDeck,
    listTestParts,
    type LinkDeck,
    type SubmittedDeck,
} from '../api/deck-reviews';
import { submittedKey } from '../hooks/use-deck-reviews';
import { decksKey, useDeckAction } from '../hooks/use-decks';

const exams = ['IELTS', 'VSTEP'] as const;

/** Which part of which test the words come from, and the way to choose another. */
export function ReadingLink({
    deck,
    editable,
}: {
    deck: SubmittedDeck;
    editable: boolean;
}) {
    const t = useTranslations('vocabulary.review.reading');
    const { part } = useExamText();
    const [open, setOpen] = useState(false);
    if (!editable && !deck.partCode) return null;
    return (
        <div className="grid justify-items-start gap-2">
            <h2 className="font-sans text-base font-extrabold">{t('title')}</h2>
            <p className="font-semibold break-words">
                {deck.partCode
                    ? [deck.testTitle, part(deck.partCode)]
                          .filter(Boolean)
                          .join(' · ')
                    : t('none')}
            </p>
            {editable && (
                <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setOpen(true)}
                >
                    {t('change')}
                </Button>
            )}
            {open && <Picker deck={deck} onClose={() => setOpen(false)} />}
        </div>
    );
}

function Picker({
    deck,
    onClose,
}: {
    deck: SubmittedDeck;
    onClose: () => void;
}) {
    const t = useTranslations('vocabulary.review.reading');
    const content = useTranslations('content');
    const { part } = useExamText();
    const message = useErrorMessage();
    // No DialogTrigger opens this, so the button that did is remembered here.
    const [opener] = useState(() => document.activeElement as HTMLElement);
    const [exam, setExam] = useState<(typeof exams)[number]>('IELTS');
    const [testId, setTest] = useState(deck.testId ?? '');
    const [partCode, setPart] = useState(deck.partCode ?? '');
    const tests = useQuery({
        queryKey: ['vocabulary', 'test-parts', exam],
        queryFn: () => listTestParts(exam),
    });
    const queries = useQueryClient();
    const save = useDeckAction(
        (body: LinkDeck) => linkDeck(deck.id, body),
        decksKey,
    );
    const send = (body: LinkDeck) => {
        if (save.isPending) return;
        save.mutate(body, {
            onSuccess: ({ testId, testTitle, partCode }) => {
                // Only this: the cards may have changed, and nobody has read them again.
                queries.setQueryData<SubmittedDeck>(
                    submittedKey(deck.id),
                    (now) => now && { ...now, testId, testTitle, partCode },
                );
                onClose();
            },
        });
    };
    const test = tests.data?.find((one) => one.testId === testId);
    const known = test?.parts.some((one) => one.partCode === partCode);
    return (
        <Dialog open onOpenChange={(next) => !next && onClose()}>
            <DialogContent
                aria-describedby={undefined}
                closeLabel={content('close')}
                onCloseAutoFocus={(event) => {
                    event.preventDefault();
                    opener.focus();
                }}
            >
                <DialogTitle className="pr-10 text-2xl">
                    {t('title')}
                </DialogTitle>
                <Segments
                    label={content('list.exam')}
                    value={exam}
                    items={exams.map((code) => ({ value: code, text: code }))}
                    onChange={(next) => {
                        setExam(next);
                        setTest('');
                        setPart('');
                    }}
                />
                <ListState query={tests} rows={1}>
                    {(data) => (
                        <div className="grid grid-cols-[minmax(0,1fr)] gap-3">
                            <Select
                                value={test ? testId : ''}
                                onValueChange={(next) => {
                                    setTest(next);
                                    setPart('');
                                }}
                            >
                                <SelectTrigger
                                    aria-label={t('test')}
                                    className="h-11! w-full"
                                >
                                    <SelectValue placeholder={t('test')} />
                                </SelectTrigger>
                                <SelectContent>
                                    {data.map((one) => (
                                        <SelectItem
                                            key={one.testId}
                                            value={one.testId}
                                        >
                                            {one.title}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <Select
                                disabled={!test}
                                value={known ? partCode : ''}
                                onValueChange={setPart}
                            >
                                <SelectTrigger
                                    aria-label={t('part')}
                                    className="h-11! w-full"
                                >
                                    <SelectValue placeholder={t('part')} />
                                </SelectTrigger>
                                <SelectContent>
                                    {test?.parts.map((one) => (
                                        <SelectItem
                                            key={one.sectionId}
                                            value={one.partCode}
                                        >
                                            {part(one.partCode)}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    )}
                </ListState>
                <FormError>{save.error && message(save.error)}</FormError>
                <div className="flex flex-wrap justify-end gap-3">
                    {deck.partCode && (
                        <Button
                            variant="outline"
                            aria-disabled={save.isPending}
                            onClick={() => send({})}
                        >
                            {t('remove')}
                        </Button>
                    )}
                    <Button
                        disabled={!known}
                        aria-disabled={save.isPending}
                        onClick={() => send({ testId, partCode })}
                    >
                        {t('save')}
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    );
}
