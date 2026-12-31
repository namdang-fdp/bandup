import { BookmarkPlus, StickyNote, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import {
    useEffect,
    useEffectEvent,
    useMemo,
    useRef,
    useState,
    type ReactNode,
} from 'react';
import { Markdown } from '@/components/markdown';
import { Button } from '@/components/ui/button';
import {
    Popover,
    PopoverAnchor,
    PopoverContent,
} from '@/components/ui/popover';
import { Textarea } from '@/components/ui/textarea';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import type { TextMark } from '@/lib/exam/marked-text';
import { readPassage, type Span } from '@/lib/exam/passage-text';
import { useIsMobile } from '@/lib/hooks/use-mobile';
import { cn } from '@/lib/utils';
import type { DeckWord as Word } from '../api/attempts';
import { isPlain, useKeys, within } from '../hooks/use-keys';
import { useToast } from '../hooks/use-toast';
import {
    erase,
    limits,
    markColors,
    paint,
    spanOf,
    touches,
    trimmed,
    wordAt,
    type Highlight,
    type MarkColor,
    type MarkContent,
} from '../utils/reader';
import {
    caretAt,
    moveCaret,
    placeCaret,
    rangeOf,
    spanOfRange,
} from '../utils/selection';
import { DeckWord } from './deck-word';

/** What the reading tools work on. */
export type Reader = {
    content: MarkContent;
    /** Missing when the marks can only be looked at. */
    change?: (update: (now: MarkContent) => MarkContent) => void;
    /** Whether words can be kept for later. */
    words?: boolean;
    /** Sentences to go to. A new object goes there again. */
    show?: { spans: Span[] };
    /** The words of the deck of this part, which can be hidden. */
    deck?: {
        attempt: string;
        words: Word[];
        on: boolean;
        onChange: (on: boolean) => void;
    };
};

/** Every colour has a line of its own, for who cannot tell the colours apart. */
const looks: Record<MarkColor, string> = {
    YELLOW: 'bg-mark-yellow decoration-solid',
    GREEN: 'bg-mark-green decoration-dashed',
    PINK: 'bg-mark-pink decoration-wavy',
};
const line = 'underline decoration-2 underline-offset-[5px]';

const evidence = 'evidence';

/** What the toolbar is about: some selected letters, or a mark that was opened. */
type Target = Span & {
    opened: boolean;
    /** Opened with the keyboard, which then has to get to what opened. */
    byKey?: boolean;
};

const isIn = (list: Highlight[], span: Span) =>
    list.find((highlight) => touches(highlight, span));

export function MarkedPassage({
    text,
    reader: { content, change, words: keepsWords, show, deck },
    caret,
}: {
    /** In Markdown. */
    text: string;
    reader: Reader;
    /** Moves through the text with the arrow keys. */
    caret: boolean;
}) {
    const t = useTranslations('practice.reader');
    const toast = useToast();
    const mobile = useIsMobile();
    const [box, setBox] = useState<HTMLDivElement | null>(null);
    const bar = useRef<HTMLDivElement>(null);
    const passage = useMemo(() => readPassage(text), [text]);
    const { highlights, words } = content;
    const [target, setTarget] = useState<Target | null>(null);
    const [noting, setNoting] = useState(false);
    const [last, setLast] = useState<MarkColor>('YELLOW');

    const spans = show?.spans;
    const deckWords = deck?.on ? deck.words : undefined;
    const editable = !!change;
    const marks = useMemo<TextMark[]>(
        () => [
            ...highlights.map(({ start, end, color, note }) => ({
                id: `h${start}`,
                start,
                end,
                className: cn(
                    'cursor-pointer rounded-[3px]',
                    line,
                    looks[color],
                ),
                endClass:
                    note &&
                    'after:text-brand-text after:ml-0.5 after:inline-block after:align-super after:text-[0.6em] after:content-["●"]',
                // Without a note there is nothing to open once it cannot be changed.
                label:
                    editable || note
                        ? t(note ? 'noted' : 'highlighted', {
                              color: t(`color.${color}`),
                          })
                        : undefined,
            })),
            ...words.map((word) => ({
                ...spanOf(word),
                id: `w${word.start}`,
                className:
                    'border-brand-text cursor-pointer border-b-2 border-dotted',
                label: editable ? t('savedWord') : undefined,
            })),
            ...(deckWords ?? []).flatMap(({ cardId, start, end }) =>
                start === null || end === null
                    ? []
                    : {
                          id: `d${cardId}`,
                          start,
                          end,
                          className: cn(
                              'cursor-pointer',
                              // A word the learner saved keeps its own line.
                              !words.some((word) =>
                                  touches(spanOf(word), { start, end }),
                              ) &&
                                  'border-muted-foreground border-b border-dotted',
                          ),
                          label: t('deckWord'),
                      },
            ),
            ...(spans ?? []).map(({ start, end }) => ({
                id: evidence,
                start,
                end,
                className: 'bg-success-soft rounded-[3px] outline-none',
                target: true,
            })),
        ],
        [deckWords, editable, highlights, spans, t, words],
    );

    useEffect(() => {
        if (!show || !box) return;
        const place = box?.querySelector<HTMLElement>(
            `[data-mark~=${evidence}]`,
        );
        place?.focus({ preventScroll: true });
        // Only the passage: the whole page would move along on a phone.
        const pane = box.closest('section');
        if (!place || !pane) return;
        const view = pane.getBoundingClientRect();
        pane.scrollTop +=
            place.getBoundingClientRect().top - view.top - view.height / 3;
    }, [box, show]);

    function close() {
        setTarget(null);
        setNoting(false);
    }
    /** Back to the mark, when the focus was in what closes. */
    function leave() {
        if (target && bar.current?.contains(document.activeElement))
            box?.querySelector<HTMLElement>(
                `[role=button][data-at="${target.start}"]`,
            )?.focus({ preventScroll: true });
        close();
    }

    const onSelect = useEffectEvent(() => {
        const selection = document.getSelection();
        if (!change || !box || !selection?.rangeCount) return;
        // Writing a note selects something else.
        if (bar.current?.contains(document.activeElement)) return;
        const range = selection.getRangeAt(0);
        const span =
            !range.collapsed && box.contains(selection.anchorNode)
                ? spanOfRange(box, range)
                : null;
        const letters = span && trimmed(passage.text, span);
        if (letters) {
            setTarget({ ...letters, opened: false });
            setNoting(false);
        } else if (target && !target.opened) close();
    });
    useEffect(() => {
        let timer: ReturnType<typeof setTimeout>;
        let down = false;
        // A phone lets go of the selection a moment before it tells of the tap on a button. With a
        // mouse the toolbar waits for the end, or it would be in the way.
        const later = () => {
            clearTimeout(timer);
            if (!down) timer = setTimeout(() => onSelect(), 120);
        };
        const press = ({ pointerType }: PointerEvent) => {
            down = pointerType === 'mouse';
        };
        const release = () => {
            if (!down) return;
            down = false;
            later();
        };
        document.addEventListener('selectionchange', later);
        window.addEventListener('pointerdown', press);
        window.addEventListener('pointerup', release);
        window.addEventListener('pointercancel', release);
        return () => {
            clearTimeout(timer);
            document.removeEventListener('selectionchange', later);
            window.removeEventListener('pointerdown', press);
            window.removeEventListener('pointerup', release);
            window.removeEventListener('pointercancel', release);
        };
    }, []);

    // On a phone nothing else closes a mark that was opened, and the toolbar is in the way of
    // whatever is typed below the text.
    const onElsewhere = useEffectEvent(({ target: at }: MouseEvent) => {
        if (!mobile || !target?.opened || !(at instanceof Node)) return;
        if (!box?.contains(at) && !bar.current?.contains(at)) close();
    });
    useEffect(() => {
        const listen = (event: MouseEvent) => onElsewhere(event);
        // Before a button of the toolbar has taken itself off the page.
        document.addEventListener('click', listen, true);
        return () => document.removeEventListener('click', listen, true);
    }, []);

    /** The mark that is drawn at an element of the passage. */
    function markOf(element: Element | null): Span | undefined {
        const ids = element
            ?.closest('[data-mark]')
            ?.getAttribute('data-mark')
            ?.split(' ');
        // A highlight can hold a word. The word is the smaller one, and has no other place to click.
        const id =
            ids?.find((one) => one.startsWith('d')) ??
            ids?.find((one) => one.startsWith('w')) ??
            ids?.find((one) => one.startsWith('h'));
        return marks.find((mark) => mark.id === id);
    }
    const deckWordAt = ({ start, end }: Span) =>
        deckWords?.find((one) => one.start === start && one.end === end);
    function openMark(element: Element, byKey = false) {
        const mark = markOf(element);
        if (
            !mark ||
            (!change && !deckWordAt(mark) && !isIn(highlights, mark)?.note)
        )
            return false;
        setTarget({ start: mark.start, end: mark.end, opened: true, byKey });
        setNoting(false);
        return true;
    }

    /** What a key is meant for: the selection, the mark with the focus, or the one at the caret. */
    function aim(): Span | undefined {
        if (target) return target;
        const element = document.activeElement;
        if (!element || !box) return;
        if (box.contains(element)) {
            const mark = markOf(element);
            if (mark) return mark;
        }
        const at = caret && caretAt(box, document.getSelection()!);
        if (typeof at === 'number')
            return isIn(highlights, { start: at, end: at + 1 });
    }

    function put(span: Span, color: MarkColor, open: boolean) {
        const next = paint(highlights, { ...span, color });
        if (next.length > limits.highlights) return toast.stop('fullMarks');
        change!((now) => ({
            ...now,
            highlights: paint(now.highlights, { ...span, color }),
        }));
        setLast(color);
        if (open) {
            // It may have grown together with others.
            const { start, end } = isIn(next, span)!;
            setTarget({ start, end, opened: true });
            setNoting(true);
        } else {
            document.getSelection()?.collapseToEnd();
            close();
        }
    }
    function note(span: Span) {
        const old = isIn(highlights, span);
        if (!old) return put(span, last, true);
        setTarget({ start: old.start, end: old.end, opened: true });
        setNoting(true);
    }
    function remove(span: Span) {
        change!((now) => ({
            ...now,
            highlights: erase(now.highlights, span),
            words: now.words.filter((word) => !touches(spanOf(word), span)),
        }));
        if (!target?.opened) document.getSelection()?.collapseToEnd();
        close();
        box?.closest<HTMLElement>('[tabindex]')?.focus({
            preventScroll: true,
        });
    }
    const word = target && wordAt(passage.text, passage.blocks, target);
    const known = target && words.find((one) => touches(spanOf(one), target));
    function keepWord() {
        if (!known && words.length >= limits.words)
            return toast.stop('fullWords');
        change!((now) => ({
            ...now,
            words: known
                ? now.words.filter(({ start }) => start !== known.start)
                : [...now.words, word!].sort((a, b) => a.start - b.start),
        }));
        document.getSelection()?.collapseToEnd();
        close();
    }

    useKeys((event) => {
        const { activeElement } = document;
        // Typing is typing.
        if (activeElement?.matches('input, textarea, select')) return;
        if (event.key === 'Escape') return target ? leave : undefined;
        if (event.key === 'Tab' && !event.shiftKey && target && bar.current) {
            if (bar.current.contains(activeElement)) return;
            // A note that can only be read has none.
            const first = bar.current.querySelector<HTMLElement>('button');
            return first ? () => first.focus() : undefined;
        }
        if (!change) return;
        const span = aim();
        if (!span) return;
        const color = markColors.find((_, i) => isPlain(event, `${i + 1}`));
        if (color) return () => put(span, color, false);
        if (isPlain(event, 'n')) return () => note(span);
        // The big key of a Mac says delete too.
        if (isPlain(event, 'delete') || isPlain(event, 'backspace'))
            return isIn(highlights, span) ||
                words.some((one) => touches(spanOf(one), span))
                ? () => remove(span)
                : undefined;
    });

    const highlight = target && isIn(highlights, target);
    const writing =
        !!highlight && target.opened && (noting || !!highlight.note);
    const deckWord = target?.opened ? deckWordAt(target) : undefined;
    const tools = target && (change || deckWord || writing) && (
        <div
            ref={bar}
            role={change ? 'toolbar' : 'group'}
            aria-label={change ? t('tools') : t(deckWord ? 'deckWord' : 'note')}
            className="grid gap-2"
            // A press would take the selection away.
            onMouseDown={(event) => {
                if (!(event.target instanceof HTMLTextAreaElement))
                    event.preventDefault();
            }}
        >
            {change && (
                <div className="flex justify-center gap-0.5">
                    {markColors.map((color, i) => (
                        <Tool
                            key={color}
                            label={t(`color.${color}`)}
                            shortcut={`${i + 1}`}
                            pressed={
                                target.opened && highlight?.color === color
                            }
                            onClick={() => put(target, color, false)}
                        >
                            <span
                                className={cn(
                                    'text-foreground grid size-7 place-items-center rounded-lg text-base leading-none font-extrabold',
                                    line,
                                    'underline-offset-2',
                                    looks[color],
                                )}
                            >
                                A
                            </span>
                        </Tool>
                    ))}
                    <Tool
                        label={t('note')}
                        shortcut="N"
                        onClick={() => note(target)}
                    >
                        <StickyNote aria-hidden="true" className="size-5" />
                    </Tool>
                    {keepsWords && (word || known) && (
                        <Tool
                            label={t(known ? 'forgetWord' : 'keepWord')}
                            pressed={!!known}
                            onClick={keepWord}
                        >
                            <BookmarkPlus
                                aria-hidden="true"
                                className="size-5"
                            />
                        </Tool>
                    )}
                    {highlight && (
                        <Tool
                            label={t('remove')}
                            shortcut="Delete"
                            onClick={() => remove(target)}
                        >
                            <Trash2 aria-hidden="true" className="size-5" />
                        </Tool>
                    )}
                </div>
            )}
            {deckWord && deck && (
                <Focused when={!!target.byKey}>
                    <DeckWord attempt={deck.attempt} word={deckWord} />
                </Focused>
            )}
            {writing &&
                (change ? (
                    <Textarea
                        aria-label={t('note')}
                        autoFocus={noting}
                        rows={3}
                        maxLength={limits.note}
                        value={highlight.note}
                        onChange={({ target: { value } }) =>
                            change((now) => ({
                                ...now,
                                highlights: now.highlights.map((one) =>
                                    one.start === highlight.start
                                        ? { ...one, note: value }
                                        : one,
                                ),
                            }))
                        }
                        className="min-h-20 resize-none"
                    />
                ) : (
                    <p className="max-h-60 overflow-y-auto px-2 py-1 font-semibold break-words whitespace-pre-wrap">
                        {highlight.note}
                    </p>
                ))}
        </div>
    );

    return (
        <div
            ref={setBox}
            className="relative"
            onClick={({ target }) => {
                // What was just selected comes first.
                if (document.getSelection()?.isCollapsed !== false)
                    if (!openMark(target as Element)) close();
            }}
            onKeyDown={(event) => {
                if (!['Enter', ' '].includes(event.key)) return;
                if ((event.target as Element).matches('[role=button]')) {
                    event.preventDefault();
                    openMark(event.target as Element, true);
                }
            }}
        >
            <Markdown
                className="gap-4 text-[1.0625rem] leading-[1.75]"
                marks={marks}
            >
                {text}
            </Markdown>
            {caret && box && <Caret box={box} />}
            {mobile
                ? tools && (
                      <div
                          className="bg-popover fixed inset-x-0 bottom-0 z-40 border-t p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-lg"
                          onClick={(event) => event.stopPropagation()}
                      >
                          {tools}
                      </div>
                  )
                : target &&
                  tools &&
                  box && (
                      <Beside box={box} span={target} onClose={leave}>
                          {tools}
                      </Beside>
                  )}
        </div>
    );
}

/** Takes the focus once, so that a screen reader reads it. */
function Focused({ when, children }: { when: boolean; children: ReactNode }) {
    const at = useRef<HTMLDivElement>(null);
    const first = useEffectEvent(() => {
        if (when) at.current?.focus({ preventScroll: true });
    });
    useEffect(() => first(), []);
    return (
        <div ref={at} tabIndex={-1} className="px-2 py-1 outline-none">
            {children}
        </div>
    );
}

function Tool({
    label,
    shortcut,
    pressed,
    onClick,
    children,
}: {
    label: string;
    shortcut?: string;
    pressed?: boolean;
    onClick: () => void;
    children: ReactNode;
}) {
    return (
        <Tooltip>
            <TooltipTrigger asChild>
                <Button
                    variant="ghost"
                    size="icon"
                    aria-label={label}
                    aria-pressed={pressed}
                    aria-keyshortcuts={shortcut}
                    onClick={onClick}
                    className="aria-pressed:bg-accent"
                >
                    {children}
                </Button>
            </TooltipTrigger>
            <TooltipContent>
                {shortcut ? `${label} (${shortcut})` : label}
            </TooltipContent>
        </Tooltip>
    );
}

/** The toolbar next to some letters. The focus stays where it was. */
function Beside({
    box,
    span,
    onClose,
    children,
}: {
    box: HTMLDivElement;
    span: Span;
    onClose: () => void;
    children: ReactNode;
}) {
    const { start, end } = span;
    const anchor = useMemo(
        () => ({
            current: {
                getBoundingClientRect: () =>
                    (
                        rangeOf(box, { start, end }) ?? box
                    ).getBoundingClientRect(),
                // Follows the text when it scrolls.
                contextElement: box,
            },
        }),
        [box, start, end],
    );
    return (
        <Popover open>
            <PopoverAnchor virtualRef={anchor} />
            <PopoverContent
                side="top"
                sideOffset={8}
                collisionPadding={12}
                className="w-auto max-w-80 p-1.5"
                onOpenAutoFocus={(event) => event.preventDefault()}
                onCloseAutoFocus={(event) => event.preventDefault()}
                onEscapeKeyDown={onClose}
                onInteractOutside={(event) => {
                    event.preventDefault();
                    const { target } = event;
                    // The passage itself knows what a click in it means.
                    if (!box?.contains(target as Node)) onClose();
                }}
                onClick={(event) => event.stopPropagation()}
            >
                {children}
            </PopoverContent>
        </Popover>
    );
}

/** Drawn by hand: a browser shows no caret in text that cannot be edited. */
function Caret({ box }: { box: HTMLDivElement }) {
    const [place, setPlace] = useState<{
        left: number;
        top: number;
        height: number;
    } | null>(null);
    useEffect(() => {
        const passage = box;
        const pane = passage.closest<HTMLElement>('[tabindex]') ?? passage;
        const draw = () => {
            const selection = document.getSelection();
            const { focusNode, focusOffset } = selection ?? {};
            if (!focusNode || !passage.contains(focusNode))
                return setPlace(null);
            const range = document.createRange();
            range.setStart(focusNode, focusOffset!);
            const rect =
                [...range.getClientRects()].at(-1) ??
                range.getBoundingClientRect();
            const origin = passage.getBoundingClientRect();
            setPlace({
                left: rect.left - origin.left,
                top: rect.top - origin.top,
                height: rect.height,
            });
            const view = pane.getBoundingClientRect();
            if (rect.top < view.top + 40)
                pane.scrollBy({ top: rect.top - view.top - 40 });
            else if (rect.bottom > view.bottom - 40)
                pane.scrollBy({ top: rect.bottom - view.bottom + 40 });
        };
        const onKey = (event: KeyboardEvent) => {
            // The outline of an essay stands in the same column, and has a caret of its own.
            if (within(event, 'input, textarea')) return;
            if (moveCaret(passage, event)) event.preventDefault();
        };
        const resized = new ResizeObserver(draw);
        resized.observe(passage);
        document.addEventListener('selectionchange', draw);
        pane.addEventListener('keydown', onKey);
        pane.focus({ preventScroll: true });
        const { focusNode } = document.getSelection() ?? {};
        if (!focusNode || !passage.contains(focusNode))
            placeCaret(passage, pane.getBoundingClientRect().top);
        return () => {
            resized.disconnect();
            document.removeEventListener('selectionchange', draw);
            pane.removeEventListener('keydown', onKey);
        };
    }, [box]);
    return (
        place && (
            <span
                aria-hidden="true"
                data-slot="caret"
                className="bg-brand-text pointer-events-none absolute w-0.5 animate-pulse motion-reduce:animate-none"
                style={place}
            />
        )
    );
}
