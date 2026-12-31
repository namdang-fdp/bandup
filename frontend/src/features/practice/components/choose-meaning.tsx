import { useTranslations } from 'next-intl';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { FormError } from '@/components/form-error';
import { SaveCards } from '@/components/save-cards';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import type { SavedWord } from '../api/attempts';
import { useSaveMeaning } from '../hooks/use-attempt-words';

const few = 4;
const other = 'other';

/** The place in the list that has the focus first. */
export const focusMeaning = (word: SavedWord) => {
    const group = document.getElementById(groupOf(word));
    const radio =
        group?.querySelector<HTMLElement>('[role=radio][aria-checked=true]') ??
        group?.querySelector<HTMLElement>('[role=radio]');
    group?.scrollIntoView({ block: 'center' });
    radio?.focus({ preventScroll: true });
};
const groupOf = ({ id }: SavedWord) => `meanings-${id}`;

/** What a word can mean, with the meaning in use chosen, and a place to write another one. */
export function ChooseMeaning({
    attempt,
    word,
    elsewhere,
    focus,
    onDone,
    onCancel,
}: {
    attempt: string;
    word: SavedWord;
    /** The name of a new deck, when the usual one is full. */
    elsewhere: string | null;
    focus: boolean;
    onDone: () => void;
    onCancel?: () => void;
}) {
    const t = useTranslations('practice.words');
    const message = useErrorMessage();
    const save = useSaveMeaning(attempt);
    const field = useId();
    const { term, senses, meaningVi } = word;
    const current = senses.findIndex((sense) => sense.meaningVi === meaningVi);
    const [choice, choose] = useState(
        current >= 0 ? String(current) : meaningVi ? other : '',
    );
    const [typed, type] = useState(current < 0 ? (meaningVi ?? '') : '');
    const [all, showAll] = useState(senses.length <= few || current >= few);
    const fifth = useRef<HTMLButtonElement>(null);
    const opened = useRef(false);
    useEffect(() => {
        // The button that was pressed is gone.
        if (all && opened.current) fifth.current?.focus();
    }, [all]);
    useEffect(() => {
        if (focus) focusMeaning(word);
        // Only when it opens.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    const sense =
        choice === other
            ? { meaningVi: typed.trim(), partOfSpeech: null }
            : senses[Number(choice || NaN)];
    const ready = !!sense?.meaningVi;
    function submit(event: FormEvent) {
        event.preventDefault();
        if (!ready || save.isPending || elsewhere !== null) return;
        save.mutate(
            {
                word: word.id!,
                meaningVi: sense.meaningVi,
                partOfSpeech: sense.partOfSpeech ?? undefined,
            },
            { onSuccess: onDone },
        );
    }
    return (
        <form
            onSubmit={submit}
            onKeyDown={(event) => {
                if (event.key === 'Escape') onCancel?.();
            }}
            className="grid min-w-0 gap-2"
        >
            <RadioGroup
                id={groupOf(word)}
                aria-label={t('meaningOf', { word: term })}
                value={choice}
                onValueChange={choose}
                className="gap-0.5"
            >
                {(all ? senses : senses.slice(0, few)).map((one, i) => (
                    <div key={i} className="flex items-start gap-3">
                        <RadioGroupItem
                            ref={i === few ? fifth : undefined}
                            value={String(i)}
                            id={`${field}-${i}`}
                            className="mt-3.5"
                        />
                        <label
                            htmlFor={`${field}-${i}`}
                            className="min-h-11 min-w-0 flex-1 cursor-pointer py-2.5 break-words"
                        >
                            <span lang="vi">{one.meaningVi}</span>{' '}
                            {one.partOfSpeech && (
                                <span className="text-muted-foreground ml-1 text-sm font-semibold">
                                    {one.partOfSpeech}
                                </span>
                            )}
                        </label>
                    </div>
                ))}
                {!all && (
                    <Button
                        type="button"
                        variant="ghost"
                        className="text-brand-text ml-2 justify-self-start"
                        onClick={() => {
                            opened.current = true;
                            showAll(true);
                        }}
                    >
                        {t('more')}
                        <span className="sr-only">
                            {t('moreOf', { word: term })}
                        </span>
                    </Button>
                )}
                <div className="flex items-center gap-3">
                    <RadioGroupItem value={other} aria-label={t('other')} />
                    <Input
                        lang="vi"
                        aria-label={t('otherOf', { word: term })}
                        placeholder={t('other')}
                        maxLength={1000}
                        value={typed}
                        onChange={({ target }) => {
                            type(target.value);
                            choose(other);
                        }}
                        className="min-w-0 flex-1"
                    />
                </div>
            </RadioGroup>
            {elsewhere === null ? (
                <Button
                    type="submit"
                    variant="secondary"
                    aria-label={t('saveOf', { word: term })}
                    disabled={!ready || save.isPending}
                    className="justify-self-start"
                >
                    {t('save')}
                </Button>
            ) : (
                ready && (
                    <div className="justify-self-start">
                        <SaveCards
                            icon
                            // Another meaning has not been saved yet.
                            key={sense.meaningVi}
                            newTitle={elsewhere}
                            items={[
                                {
                                    term,
                                    meaningVi: sense.meaningVi,
                                    partOfSpeech:
                                        sense.partOfSpeech ?? undefined,
                                    ipa: word.ipa ?? undefined,
                                    sourceSentence: word.sentence,
                                },
                            ]}
                        >
                            {t('saveElsewhere', { word: term })}
                        </SaveCards>
                    </div>
                )
            )}
            <FormError>{save.error && message(save.error)}</FormError>
        </form>
    );
}
