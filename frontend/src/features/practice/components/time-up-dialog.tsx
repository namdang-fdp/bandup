import { Check, Copy } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useState } from 'react';
import { useExamText } from '@/components/exam/exam-labels';
import { FormError } from '@/components/form-error';
import {
    AlertDialog,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { MorphButton } from '@/components/ui/morph-button';
import { Textarea } from '@/components/ui/textarea';
import type { Attempt, PaperSection } from '../api/attempts';
import { useCountdown } from '../hooks/use-countdown';
import { countOf, isAnswered, questionsOf } from '../utils/questions';
import type { Answer } from '../utils/pending-answers';

/** Nothing can be answered any more, so submitting is all that is left. */
export function TimeUpDialog({
    attempt,
    sections,
    answers,
    unsent,
    refusedAt,
    late,
    busy,
    error,
    onSubmit,
}: {
    attempt: Attempt;
    sections: PaperSection[];
    answers: Map<string, Answer>;
    unsent: string[];
    /** From this moment the server takes no more answers. */
    refusedAt: string | null;
    late: boolean;
    busy: boolean;
    error?: string;
    onSubmit: () => void;
}) {
    const t = useTranslations('practice.attempt');
    const count = unsent.length;
    const all = sections.flatMap(questionsOf);
    const stored = new Set(
        attempt.sections
            .flatMap(({ answers }) => answers)
            .filter(({ choices, text }) =>
                isAnswered({ choices, text: text ?? '' }),
            )
            .map(({ questionId }) => questionId),
    );
    return (
        <AlertDialog open>
            <AlertDialogContent
                className="flex max-h-[85dvh] flex-col"
                onOpenAutoFocus={(event) => {
                    // Someone may be typing right now: no button may catch their Enter.
                    event.preventDefault();
                    (event.currentTarget as HTMLElement).focus();
                }}
            >
                <AlertDialogHeader>
                    <AlertDialogTitle>{t('timeUp')}</AlertDialogTitle>
                    <AlertDialogDescription>
                        {busy ? (
                            t('timeUpBusy')
                        ) : count && !late ? (
                            <Trying count={count} until={refusedAt} />
                        ) : count ? (
                            t('timeUpLost', { count })
                        ) : (
                            t('timeUpStored', {
                                done: countOf(
                                    all.filter(({ id }) => stored.has(id)),
                                ),
                                total: countOf(all),
                            })
                        )}
                    </AlertDialogDescription>
                </AlertDialogHeader>
                {late && count > 0 && !busy && (
                    <Lost
                        sections={sections}
                        answers={answers}
                        unsent={unsent}
                    />
                )}
                <FormError>{error}</FormError>
                <AlertDialogFooter>
                    {!busy && (
                        <Button variant="outline" asChild>
                            <Link href="/practice">{t('later')}</Link>
                        </Button>
                    )}
                    <MorphButton
                        phase={busy ? 'busy' : 'idle'}
                        busyLabel={t('submitting')}
                        onClick={onSubmit}
                    >
                        {t(!count ? 'submit' : late ? 'submitSaved' : 'retry')}
                    </MorphButton>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}

function Trying({ count, until }: { count: number; until: string | null }) {
    const t = useTranslations('practice.attempt');
    return t('timeUpTrying', { count, seconds: useCountdown(until) ?? 0 });
}

/** The answers that came too late. What was written can still be taken along. */
function Lost({
    sections,
    answers,
    unsent,
}: {
    sections: PaperSection[];
    answers: Map<string, Answer>;
    unsent: string[];
}) {
    const t = useTranslations('practice.attempt');
    const text = useExamText();
    const several = new Set(sections.map(({ skill }) => skill)).size > 1;
    return (
        <ul className="-mx-2 grid min-h-0 gap-4 overflow-y-auto px-2 py-1">
            {sections.map((section) => {
                const lost = questionsOf(section).filter(({ id }) =>
                    unsent.includes(id),
                );
                if (!lost.length) return null;
                const part = text.part(section.partCode, several);
                const written = answers.get(lost[0].id)?.text;
                return (
                    <li key={section.id} className="grid gap-2">
                        {section.skill === 'WRITING' ? (
                            written && <Written name={part} text={written} />
                        ) : (
                            <p className="font-bold">
                                {t('lostOf', {
                                    part,
                                    questions: lost
                                        .map(({ label }) => label)
                                        .join(', '),
                                })}
                            </p>
                        )}
                    </li>
                );
            })}
        </ul>
    );
}

function Written({ name, text }: { name: string; text: string }) {
    const t = useTranslations('practice.attempt');
    const [copied, setCopied] = useState(false);
    return (
        <>
            <div className="flex items-center justify-between gap-3">
                <p className="font-bold">{name}</p>
                <Button
                    variant="ghost"
                    className="text-brand-text px-3"
                    onClick={() =>
                        // Refused by the browser? The text is there to select.
                        void navigator.clipboard?.writeText(text).then(
                            () => setCopied(true),
                            () => {},
                        )
                    }
                >
                    {copied ? (
                        <Check aria-hidden="true" />
                    ) : (
                        <Copy aria-hidden="true" />
                    )}
                    {t(copied ? 'copied' : 'copy')}
                </Button>
            </div>
            <Textarea
                readOnly
                aria-label={name}
                value={text}
                className="field-sizing-fixed h-32 resize-none text-sm font-medium"
            />
        </>
    );
}
