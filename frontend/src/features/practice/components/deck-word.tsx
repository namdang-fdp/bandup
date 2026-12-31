import { BookmarkPlus, Check } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import type { ResultQuestion, DeckWord as Word } from '../api/attempts';
import { useAddWords } from '../hooks/use-attempt-words';
import { useToast } from '../hooks/use-toast';
import { touches } from '../utils/reader';

const most = 3;

/** Words of the deck that stand in the sentences with the answer, those not known yet first. */
export const wordsIn = (words: Word[], evidence: ResultQuestion['evidence']) =>
    words
        .filter(
            ({ start, end }) =>
                start !== null &&
                end !== null &&
                evidence.some((span) => touches({ start, end }, span)),
        )
        .sort((a, b) => Number(a.known) - Number(b.known))
        .slice(0, most);

/** One word of the deck of a part, with the way to keep it. */
export function DeckWord({ attempt, word }: { attempt: string; word: Word }) {
    const t = useTranslations('practice.words');
    const toast = useToast();
    const add = useAddWords(attempt);
    const about = [word.ipa, word.partOfSpeech].filter(Boolean).join(' · ');
    return (
        <div className="flex items-center justify-between gap-3">
            <div className="min-w-0 break-words">
                <p>
                    <span lang="en" className="font-extrabold">
                        {word.term}
                    </span>
                    {about && (
                        <span
                            lang="en"
                            className="text-muted-foreground ml-2 text-sm font-semibold"
                        >
                            {about}
                        </span>
                    )}
                </p>
                <p lang="vi">{word.meaningVi}</p>
            </div>
            <Button
                variant="ghost"
                size="icon"
                aria-label={t(word.saved ? 'kept' : 'keep', {
                    word: word.term,
                })}
                // Not `disabled`, which would drop the focus.
                aria-disabled={word.saved || add.isPending}
                onClick={() => {
                    if (word.saved || add.isPending) return;
                    add.mutate(word.cardId, {
                        onError: () => toast.stop('wordNotKept'),
                    });
                }}
                className="text-brand-text aria-disabled:text-success shrink-0 aria-disabled:cursor-default"
            >
                {word.saved ? (
                    <Check aria-hidden="true" className="size-5" />
                ) : (
                    <BookmarkPlus aria-hidden="true" className="size-5" />
                )}
            </Button>
        </div>
    );
}

/** Below the solution of a question that went wrong. Not a claim that these words were why. */
export function WordsOfAnswer({
    attempt,
    words,
}: {
    attempt: string;
    words: Word[];
}) {
    const t = useTranslations('practice.words');
    if (!words.length) return null;
    return (
        <div className="grid gap-1 rounded-2xl border-2 px-4 py-3">
            <h4 className="font-sans text-base font-extrabold">
                {t('ofAnswer')}
            </h4>
            <ul className="divide-y">
                {words.map((word) => (
                    <li key={word.cardId} className="py-1.5">
                        <DeckWord attempt={attempt} word={word} />
                    </li>
                ))}
            </ul>
        </div>
    );
}
