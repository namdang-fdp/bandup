import { Pencil } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Image from 'next/image';
import Link from 'next/link';
import {
    useEffect,
    useId,
    useRef,
    useState,
    type FormEvent,
    type ReactNode,
} from 'react';
import { FormError } from '@/components/form-error';
import { SaveCards } from '@/components/save-cards';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { MorphButton } from '@/components/ui/morph-button';
import { Skeleton } from '@/components/ui/skeleton';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import { cn } from '@/lib/utils';
import type { PartDeck, SavedWord } from '../api/attempts';
import { useAttemptText } from '../hooks/use-attempt-text';
import {
    useAddWords,
    useAttemptWords,
    useSaveMeaning,
} from '../hooks/use-attempt-words';
import { ChooseMeaning, focusMeaning } from './choose-meaning';

/** The words of what was just read: those that were saved, and the deck of each part. */
export function AttemptWords({
    id,
    title,
    study,
}: {
    id: string;
    /** Of the test. */
    title: string;
    /** The button that opens the learner's own copy of a deck. */
    study: (deck: PartDeck, label: string) => ReactNode;
}) {
    const t = useTranslations('practice.words');
    const heading = useId();
    const { words, late } = useAttemptWords(id);
    // Nothing while it loads or fails: the result above matters more.
    if (!words || (!words.saved.length && !words.decks.length)) return null;
    const { saved, decks, highlights, notes } = words;
    const marks = [
        highlights > 0 && t('highlights', { count: highlights }),
        notes > 0 && t('notes', { count: notes }),
    ].filter(Boolean);
    return (
        <Card
            role="region"
            aria-labelledby={heading}
            className="gap-5 px-5 py-5 md:px-7"
        >
            <h2 id={heading} className="text-2xl">
                {t('title')}
            </h2>
            {saved.length > 0 && (
                <SavedWords
                    id={id}
                    title={title}
                    saved={saved}
                    late={late}
                    full={words.deckFull}
                />
            )}
            {decks.length > 0 && (
                <section aria-labelledby={`${heading}d`}>
                    <h3
                        id={`${heading}d`}
                        className="font-sans text-base font-extrabold"
                    >
                        {t('decks')}
                    </h3>
                    <ul className="divide-y">
                        {decks.map((deck) => (
                            <DeckRow
                                key={deck.deckId}
                                deck={deck}
                                named={decks.length > 1}
                                study={study}
                            />
                        ))}
                    </ul>
                </section>
            )}
            {marks.length > 0 && (
                <Link
                    href={`/attempts/${id}/review`}
                    className="text-brand-text focus-visible:ring-ring/50 justify-self-start rounded-md font-bold underline underline-offset-4 outline-none focus-visible:ring-[3px]"
                >
                    {marks.join(' · ')}
                </Link>
            )}
        </Card>
    );
}

function DeckRow({
    deck,
    named,
    study,
}: {
    deck: PartDeck;
    named: boolean;
    study: (deck: PartDeck, label: string) => ReactNode;
}) {
    const t = useTranslations('practice.words');
    const text = useAttemptText();
    return (
        <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
            <div className="min-w-0 flex-1 basis-40">
                <p className="font-extrabold break-words">{deck.title}</p>
                <p className="text-muted-foreground text-sm font-semibold">
                    {[
                        named && text.part(deck.partCode, true),
                        t('known', {
                            known: deck.knownCount,
                            count: deck.itemCount,
                        }),
                    ]
                        .filter(Boolean)
                        .join(' · ')}
                </p>
            </div>
            {study(deck, t('studyOf', { title: deck.title }))}
        </li>
    );
}

/** The words that were kept while reading, each with its meaning or a place to write it. */
export function SavedWords({
    id,
    title,
    saved,
    late,
    full,
}: {
    /** Of the attempt. */
    id: string;
    /** Of the test, for the name of a new deck. */
    title: string;
    saved: SavedWord[];
    /** The meanings that are not here by now will not come soon. */
    late: boolean;
    /** The deck they go to takes no more. */
    full: boolean;
}) {
    const t = useTranslations('practice.words');
    const message = useErrorMessage();
    const heading = useId();
    const add = useAddWords(id);
    const old = saved.some(({ status }) => status === null);
    const unsure = saved.filter(({ needsCheck }) => needsCheck);
    const fromDictionary = saved.some(({ senses }) =>
        senses.some((sense) => sense.fromDictionary),
    );
    return (
        <section aria-labelledby={heading}>
            <h3 id={heading} className="font-sans text-base font-extrabold">
                {t('saved')}
            </h3>
            {unsure.length > 0 && (
                <Reminder
                    count={unsure.length}
                    onChoose={() => focusMeaning(unsure[0])}
                />
            )}
            <ul className="divide-y">
                {saved.map((word) => (
                    <SavedRow
                        key={`${word.partCode} ${word.start}`}
                        attempt={id}
                        word={word}
                        late={late}
                        elsewhere={
                            full ? t('newDeck', { title }).slice(0, 200) : null
                        }
                    />
                ))}
            </ul>
            {fromDictionary && (
                <p className="text-muted-foreground mt-1 text-sm">
                    {t.rich('source', {
                        source: (chunks) => (
                            <SourceLink href="https://vi.wiktionary.org/">
                                {chunks}
                            </SourceLink>
                        ),
                        license: (chunks) => (
                            <SourceLink href="https://creativecommons.org/licenses/by-sa/4.0/">
                                {chunks}
                            </SourceLink>
                        ),
                    })}
                </p>
            )}
            <FormError>{add.error && message(add.error)}</FormError>
            {old && (
                <MorphButton
                    className="mt-2"
                    phase={add.isPending ? 'busy' : 'idle'}
                    busyLabel={t('adding')}
                    onClick={() => add.mutate(undefined)}
                >
                    {t('add')}
                </MorphButton>
            )}
        </section>
    );
}

function SourceLink({ href, children }: { href: string; children: ReactNode }) {
    return (
        <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="focus-visible:ring-ring/50 rounded-sm underline underline-offset-2 outline-none focus-visible:ring-[3px]"
        >
            {children}
        </a>
    );
}

/** Once for the whole list, however many words there are. */
function Reminder({
    count,
    onChoose,
}: {
    count: number;
    onChoose: () => void;
}) {
    const t = useTranslations('practice.words');
    return (
        <div className="bg-brand-soft my-2 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl px-4 py-3">
            <Image src="/bu-hello.svg" width={48} height={48} alt="" />
            <p role="status" className="min-w-0 flex-1 basis-48 font-bold">
                {t('several', { count })}
            </p>
            <Button onClick={onChoose}>{t('choose')}</Button>
        </div>
    );
}

function SavedRow({
    attempt,
    word,
    late,
    elsewhere,
}: {
    attempt: string;
    word: SavedWord;
    late: boolean;
    /** The name of a new deck, when the usual one is full. */
    elsewhere: string | null;
}) {
    const t = useTranslations('practice.words');
    const [editing, edit] = useState(false);
    const pencil = useRef<HTMLButtonElement>(null);
    const back = useRef(false);
    useEffect(() => {
        if (editing || !back.current) return;
        // The field with the focus is gone.
        back.current = false;
        pencil.current?.focus();
    }, [editing, word]);
    const { term, status, meaningVi } = word;
    const asks =
        word.id !== null &&
        (editing ||
            word.needsCheck ||
            status === 'NEEDS_MEANING' ||
            (status === 'WAITING' && late));
    let state: ReactNode = null;
    const chooses = asks && word.senses.length > 0;
    const Form = chooses ? ChooseMeaning : MeaningForm;
    if (asks)
        state = (
            <Form
                attempt={attempt}
                word={word}
                // A word with a card only gets another meaning.
                elsewhere={meaningVi ? null : elsewhere}
                focus={editing}
                onDone={() => {
                    back.current = true;
                    edit(false);
                }}
                onCancel={editing ? () => edit(false) : undefined}
            />
        );
    else if (status === 'WAITING')
        state = !late && (
            <Skeleton className="h-6 w-40 rounded-lg">
                <span className="sr-only">{t('waiting')}</span>
            </Skeleton>
        );
    else if (meaningVi)
        state = (
            <div className="flex min-w-0 flex-1 items-center justify-between gap-2">
                <p className="min-w-0 break-words">
                    <span lang="vi">{meaningVi}</span>{' '}
                    {word.partOfSpeech && (
                        <span className="text-muted-foreground ml-1 text-sm font-semibold">
                            {word.partOfSpeech}
                        </span>
                    )}
                    {status === 'READY' && word.byAi && (
                        <span className="bg-brand-soft text-brand-text ml-2 inline-block rounded-full px-2 py-0.5 text-xs font-extrabold">
                            {t('byBu')}
                        </span>
                    )}
                    {status === 'KNOWN_BEFORE' && word.deckTitle && (
                        <span className="text-muted-foreground block text-sm font-semibold">
                            {t('before', { deck: word.deckTitle })}
                        </span>
                    )}
                </p>
                {status === 'READY' && (
                    <Button
                        ref={pencil}
                        variant="ghost"
                        size="icon"
                        aria-label={t('edit', { word: term })}
                        onClick={() => {
                            back.current = true;
                            edit(true);
                        }}
                        className="-mr-2 shrink-0"
                    >
                        <Pencil aria-hidden="true" />
                    </Button>
                )}
            </div>
        );
    return (
        <li
            className={cn(
                'grid items-center gap-x-4 gap-y-1 py-2.5 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]',
                chooses && 'sm:items-start',
            )}
        >
            <div className={cn('min-w-0 break-words', chooses && 'sm:pt-2.5')}>
                <p lang="en" className="font-extrabold">
                    {term}{' '}
                    {word.ipa && (
                        <span className="text-muted-foreground ml-1 text-sm font-semibold">
                            {word.ipa}
                        </span>
                    )}
                </p>
                {(asks || !meaningVi) && (
                    <p lang="en" className="text-muted-foreground text-sm">
                        {word.sentence}
                    </p>
                )}
            </div>
            {state}
        </li>
    );
}

function MeaningForm({
    attempt,
    word,
    elsewhere,
    focus,
    onDone,
    onCancel,
}: {
    attempt: string;
    word: SavedWord;
    elsewhere: string | null;
    focus: boolean;
    onDone: () => void;
    onCancel?: () => void;
}) {
    const t = useTranslations('practice.words');
    const message = useErrorMessage();
    const save = useSaveMeaning(attempt);
    const [typed, type] = useState(word.meaningVi ?? '');
    const meaning = typed.trim();
    function submit(event: FormEvent) {
        event.preventDefault();
        if (!meaning || save.isPending || elsewhere !== null) return;
        save.mutate(
            { word: word.id!, meaningVi: meaning },
            { onSuccess: onDone },
        );
    }
    return (
        <form onSubmit={submit} className="grid min-w-0 gap-2">
            <div className="flex items-center gap-2">
                <Input
                    lang="vi"
                    aria-label={t('meaningOf', { word: word.term })}
                    placeholder={t('meaning')}
                    maxLength={1000}
                    autoFocus={focus}
                    value={typed}
                    onChange={({ target }) => type(target.value)}
                    onKeyDown={(event) => {
                        if (event.key === 'Escape') onCancel?.();
                    }}
                    className="min-w-0 flex-1"
                />
                {elsewhere === null ? (
                    <Button
                        type="submit"
                        variant="secondary"
                        disabled={!meaning || save.isPending}
                    >
                        {t('save')}
                    </Button>
                ) : (
                    meaning && (
                        <SaveCards
                            icon
                            // Another meaning has not been saved yet.
                            key={meaning}
                            newTitle={elsewhere}
                            items={[
                                {
                                    term: word.term,
                                    meaningVi: meaning,
                                    ipa: word.ipa ?? undefined,
                                    sourceSentence: word.sentence,
                                },
                            ]}
                        >
                            {t('saveElsewhere', { word: word.term })}
                        </SaveCards>
                    )
                )}
            </div>
            <FormError>{save.error && message(save.error)}</FormError>
        </form>
    );
}
