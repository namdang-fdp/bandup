'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { ChevronDown, ClipboardPaste, Plus, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRef, useState, type ClipboardEvent } from 'react';
import {
    useFieldArray,
    useForm,
    useFormState,
    useWatch,
    type Control,
    type UseFormReturn,
} from 'react-hook-form';
import { FormError } from '@/components/form-error';
import { OpenPage } from '@/components/open-page';
import { PasteAnswer } from '@/components/paste-answer';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { MorphButton } from '@/components/ui/morph-button';
import { Textarea } from '@/components/ui/textarea';
import { Workspace } from '@/components/workspace';
import { ApiError } from '@/lib/api/errors';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import { cn } from '@/lib/utils';
import { addCards, getDeck, type Deck, type SaveCard } from '../api/decks';
import { useAnswerQueue } from '../hooks/use-answer-queue';
import { deckKey, useDeck, useDeckAction } from '../hooks/use-decks';
import { useToast } from '../hooks/use-toast';
import {
    blankCard,
    isBlank,
    maxLength,
    rowsSchema,
    toCard,
    type CardForm,
} from '../schemas/deck';
import { cardPrompt, readCards } from '../utils/ai-prompt';
import { parseTable } from '../utils/paste';
import type { FieldProblem } from './field-error';
import { LeaveGuard } from './leave-guard';

const maxCards = 500;
type Rows = { rows: CardForm[] };

/** Typing many cards at once, like a table. */
export function AddCards({ id }: { id: string }) {
    const t = useTranslations('vocabulary');
    useAnswerQueue();
    const deck = useDeck(id);
    return (
        <OpenPage query={deck} back={{ href: `/decks/${id}`, text: t('back') }}>
            {(data) => <Table deck={data} />}
        </OpenPage>
    );
}

/** No reply, or one from a proxy that gave up: the cards may have been saved. */
const isUnsure = (error: unknown) =>
    error instanceof ApiError && (error.status === null || error.status >= 500);

/** Adds the cards once, also when the reply to an earlier try was lost. */
function useAddCards(deckId: string) {
    const queries = useQueryClient();
    /** The cards of the deck before a try whose end is not known. */
    const unsure = useRef<Set<string>>(null);

    /** What the deck does not have yet. */
    async function missing(cards: SaveCard[], before: Set<string>) {
        const { items } = await getDeck(deckId);
        const added = items.filter(({ id }) => !before.has(id));
        return cards.filter((card) => {
            const at = added.findIndex(
                ({ term, meaningVi }) =>
                    term === card.term && meaningVi === card.meaningVi,
            );
            // Two rows may hold the same card, so each one saved answers for one row.
            return at < 0 || !added.splice(at, 1);
        });
    }
    return useDeckAction(async (cards: SaveCard[]) => {
        let left = cards;
        if (unsure.current) {
            left = await missing(cards, unsure.current);
            unsure.current = null;
            if (!left.length) return;
        }
        const { items } = await queries.fetchQuery({
            queryKey: deckKey(deckId),
            queryFn: () => getDeck(deckId),
            staleTime: Infinity,
        });
        const before = new Set(items.map(({ id }) => id));
        try {
            await addCards(deckId, left);
        } catch (error) {
            if (!isUnsure(error)) throw error;
            unsure.current = before;
            // Offline this fails too. The next try looks again before it sends anything.
            const lost = await missing(left, before).catch(() => left);
            if (lost.length) throw error;
        }
    });
}

function Table({ deck }: { deck: Deck }) {
    const t = useTranslations('vocabulary.add');
    const message = useErrorMessage();
    const router = useRouter();
    const toast = useToast();
    const save = useAddCards(deck.id);
    const busy = save.isPending || save.isSuccess;
    const room = maxCards - deck.items.length;
    const form = useForm<Rows>({
        resolver: zodResolver(rowsSchema),
        defaultValues: { rows: Array.from({ length: 5 }, () => blankCard) },
    });
    const { control } = form;
    const { fields, append, remove, replace } = useFieldArray({
        control,
        name: 'rows',
    });
    const { isDirty } = useFormState({ control });
    const [tooLong, setTooLong] = useState<number | null>(null);

    function paste(
        event: ClipboardEvent<HTMLInputElement>,
        row: number,
        column: 'term' | 'meaningVi',
    ) {
        const table = parseTable(event.clipboardData.getData('text/plain'));
        if (!table) return;
        event.preventDefault();
        setTooLong(table.length > maxCards ? table.length : null);
        if (table.length > maxCards) return;
        const cells = table.map(([first = '', second = '']) =>
            column === 'term'
                ? { term: first, meaningVi: second }
                : { meaningVi: first },
        );
        const free = form.getValues('rows').length - row;
        cells.slice(0, free).forEach((cell, i) => {
            for (const [name, value] of Object.entries(cell))
                // An empty cell leaves what is there.
                if (value)
                    form.setValue(`rows.${row + i}.${name as 'term'}`, value, {
                        shouldDirty: true,
                    });
        });
        append(
            cells.slice(free).map((cell) => ({ ...blankCard, ...cell })),
            { shouldFocus: false },
        );
        if (form.formState.isSubmitted) void form.trigger();
    }

    return (
        <Workspace
            title={t('title')}
            description={t('room', { title: deck.title, count: room })}
            back={{ href: `/decks/${deck.id}`, text: deck.title }}
            actions={
                <PasteCards
                    onCards={(cards) => {
                        // Below what is typed already. Empty rows only get in the way.
                        replace([
                            ...form
                                .getValues('rows')
                                .filter((row) => !isBlank(row)),
                            ...cards,
                        ]);
                        if (form.formState.isSubmitted) void form.trigger();
                    }}
                />
            }
        >
            <form
                noValidate
                className="grid gap-5"
                onKeyDown={(event) => {
                    // Enter moves on in the table. Saving is a click, or Enter on its button.
                    if (
                        event.key === 'Enter' &&
                        event.target instanceof HTMLInputElement
                    )
                        event.preventDefault();
                }}
                onSubmit={form.handleSubmit(({ rows }) => {
                    const cards = rows
                        .filter((row) => !isBlank(row))
                        .map(toCard);
                    if (busy || !cards.length || cards.length > room) return;
                    save.mutate(cards, {
                        onSuccess: () => {
                            toast.success('cardsAdded');
                            router.push(`/decks/${deck.id}`);
                        },
                    });
                })}
            >
                <Card className="gap-3 px-4 py-5 md:px-6">
                    <ol className="grid gap-3">
                        {fields.map((field, index) => (
                            <Row
                                key={field.id}
                                index={index}
                                form={form}
                                onPaste={paste}
                                onRemove={
                                    fields.length > 1
                                        ? () => remove(index)
                                        : undefined
                                }
                                onEnter={() => {
                                    if (index + 1 < fields.length)
                                        form.setFocus(`rows.${index + 1}.term`);
                                    else
                                        append(blankCard, {
                                            focusName: `rows.${index + 1}.term`,
                                        });
                                }}
                            />
                        ))}
                    </ol>
                    <Button
                        variant="ghost"
                        className="self-start"
                        onClick={(event) => {
                            event.preventDefault();
                            append(blankCard, {
                                focusName: `rows.${fields.length}.term`,
                            });
                        }}
                    >
                        <Plus />
                        {t('more')}
                    </Button>
                    <p className="text-muted-foreground text-sm">
                        {t('paste')}
                    </p>
                </Card>
                <FormError>
                    {tooLong
                        ? t('pasteTooLong', { count: tooLong })
                        : save.error && message(save.error)}
                </FormError>
                <SaveBar
                    control={control}
                    room={room}
                    busy={busy}
                    deckId={deck.id}
                />
            </form>
            <LeaveGuard
                when={isDirty && !save.isSuccess}
                title={t('leaveTitle')}
                text={t('leaveText')}
                leave={t('leave')}
                stay={t('stay')}
            />
        </Workspace>
    );
}

/** Cards from an AI of the learner's choice, to look at in the table before they are saved. */
function PasteCards({ onCards }: { onCards: (cards: CardForm[]) => void }) {
    const t = useTranslations('vocabulary.add.ai');
    const identity = useTranslations('identity');
    const [open, setOpen] = useState(false);
    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button variant="secondary">
                    <ClipboardPaste />
                    {t('open')}
                </Button>
            </DialogTrigger>
            <DialogContent
                closeLabel={identity('close')}
                className="sm:max-w-xl"
            >
                <DialogHeader>
                    <DialogTitle>{t('open')}</DialogTitle>
                    <DialogDescription>{t('text')}</DialogDescription>
                </DialogHeader>
                <PasteAnswer
                    text={t('copyText')}
                    prompt={cardPrompt}
                    read={readCards}
                    action={t('use')}
                    onAnswer={(cards) => {
                        onCards(cards);
                        setOpen(false);
                    }}
                />
            </DialogContent>
        </Dialog>
    );
}

/** On its own, so typing draws only this again and not every row. */
function SaveBar({
    control,
    room,
    busy,
    deckId,
}: {
    control: Control<Rows>;
    room: number;
    busy: boolean;
    deckId: string;
}) {
    const t = useTranslations('vocabulary.add');
    const count = useWatch({ control, name: 'rows' }).filter(
        (row) => !isBlank({ ...blankCard, ...row }),
    ).length;
    return (
        <div className="bg-background/95 sticky bottom-0 z-10 -mx-4 grid gap-3 px-4 py-3 md:-mx-8 md:px-8">
            <FormError>
                {count > room && t('tooMany', { count: count - room })}
            </FormError>
            <div className="flex items-center justify-end gap-3">
                <Button variant="ghost" asChild>
                    <Link href={`/decks/${deckId}`}>{t('cancel')}</Link>
                </Button>
                <MorphButton
                    type="submit"
                    disabled={!count || count > room}
                    phase={busy ? 'busy' : 'idle'}
                    busyLabel={t('saving')}
                >
                    {count ? t('saveCount', { count }) : t('save')}
                </MorphButton>
            </div>
        </div>
    );
}

const details = [
    'partOfSpeech',
    'ipa',
    'exampleEn',
    'exampleVi',
    'collocations',
] as const;

function Row({
    index,
    form: { control, register, setFocus },
    onPaste,
    onRemove,
    onEnter,
}: {
    index: number;
    form: UseFormReturn<Rows>;
    onPaste: (
        event: ClipboardEvent<HTMLInputElement>,
        row: number,
        column: 'term' | 'meaningVi',
    ) => void;
    onRemove?: () => void;
    onEnter: () => void;
}) {
    const t = useTranslations('vocabulary');
    const { errors } = useFormState({ control, name: `rows.${index}` });
    const own = errors.rows?.[index];
    const [opened, open] = useState(false);
    // A mistake must not hide in a closed row.
    const wrong = details.some((name) => own?.[name]);
    const expanded = opened || wrong;
    const row = index + 1;

    const field = (name: keyof CardForm) => ({
        ...register(`rows.${index}.${name}`),
        'aria-invalid': !!own?.[name],
        'aria-describedby': own?.[name] ? `row-${index}-${name}` : undefined,
    });
    const problem = (name: keyof CardForm) =>
        own?.[name]?.message && (
            <p
                id={`row-${index}-${name}`}
                className="text-destructive text-sm font-semibold"
            >
                {t(`errors.${own[name].message as FieldProblem}`)}
            </p>
        );
    return (
        <li className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 max-md:border-b max-md:pb-3 md:grid-cols-[1.5rem_minmax(0,1fr)_minmax(0,1.4fr)_auto]">
            <span
                aria-hidden
                className="text-muted-foreground self-start py-3 font-bold tabular-nums max-md:hidden"
            >
                {row}
            </span>
            {(['term', 'meaningVi'] as const).map((name) => (
                <div
                    key={name}
                    className={cn(
                        'grid content-start gap-1',
                        name === 'meaningVi' && 'max-md:col-start-1',
                    )}
                >
                    <Input
                        {...field(name)}
                        lang={name === 'term' ? 'en' : 'vi'}
                        maxLength={maxLength[name]}
                        autoComplete="off"
                        aria-label={t(
                            name === 'term' ? 'add.termOf' : 'add.meaningOf',
                            { row },
                        )}
                        placeholder={t(`card.${name}`)}
                        onPaste={(event) => onPaste(event, index, name)}
                        onKeyDown={(event) => {
                            // Enter may only be choosing a letter with an accent.
                            if (
                                event.key !== 'Enter' ||
                                event.nativeEvent.isComposing
                            )
                                return;
                            event.preventDefault();
                            if (name === 'term')
                                setFocus(`rows.${index}.meaningVi`);
                            else onEnter();
                        }}
                    />
                    {problem(name)}
                </div>
            ))}
            <div className="flex self-start max-md:col-start-2 max-md:row-span-2 max-md:row-start-1 max-md:flex-col">
                <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-expanded={expanded}
                    aria-label={t('add.details', { row })}
                    onClick={() => open(!expanded)}
                >
                    <ChevronDown
                        className={cn(
                            'transition-transform motion-reduce:transition-none',
                            expanded && 'rotate-180',
                        )}
                    />
                </Button>
                <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    disabled={!onRemove}
                    aria-label={t('add.remove', { row })}
                    onClick={onRemove}
                >
                    <Trash2 />
                </Button>
            </div>
            {expanded && (
                <div className="grid gap-2 max-md:col-start-1 md:col-span-2 md:col-start-2 md:grid-cols-2">
                    {details.map((name) =>
                        name === 'collocations' ? (
                            <div
                                key={name}
                                className="grid gap-1 md:col-span-2"
                            >
                                <Textarea
                                    {...field(name)}
                                    aria-label={t(`card.${name}`)}
                                    placeholder={t(`card.${name}`)}
                                />
                                {problem(name)}
                            </div>
                        ) : (
                            <div key={name} className="grid gap-1">
                                <Input
                                    {...field(name)}
                                    maxLength={maxLength[name]}
                                    autoComplete="off"
                                    aria-label={t(`card.${name}`)}
                                    placeholder={t(`card.${name}`)}
                                />
                                {problem(name)}
                            </div>
                        ),
                    )}
                </div>
            )}
        </li>
    );
}
