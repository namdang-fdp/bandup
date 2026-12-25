import { Check, Eye, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, type ReactNode } from 'react';
import { cn } from '@/lib/utils';
import type { SentenceResult } from '../api/listening';
import { endsWord, endWord, nextBox, normalize, spread } from '../utils/words';

export type WordStatus = SentenceResult['words'][number];

const looks: Record<WordStatus, string> = {
    CORRECT: 'bg-success-soft text-success',
    WRONG: 'bg-destructive-soft text-destructive',
    GIVEN: 'text-foreground',
    REVEALED: 'bg-warning-soft text-warning',
};
const icons = { CORRECT: Check, WRONG: X, GIVEN: null, REVEALED: Eye };

/** One word, with a sign of its own for every status besides the colour. */
export function WordTile({
    status,
    className,
    children,
}: {
    status?: WordStatus;
    className?: string;
    children: ReactNode;
}) {
    const Icon = status && icons[status];
    return (
        <span
            data-status={status}
            className={cn(
                'relative inline-grid justify-items-center rounded-xl px-2.5 py-1.5 text-xl font-bold',
                status ? looks[status] : 'bg-muted',
                className,
            )}
        >
            {children}
            {Icon && (
                <span className="bg-card absolute -top-1.5 -right-1.5 grid size-4 place-items-center rounded-full shadow-xs">
                    <Icon aria-hidden="true" className="size-3 stroke-3" />
                </span>
            )}
        </span>
    );
}

/** One box per word. A space goes to the next, Backspace in an empty one to the one before. */
export function WordBoxes({
    words,
    typed,
    fixed,
    active,
    autoFocus,
    readOnly,
    onChange,
    onActive,
    onFinish,
    onReveal,
}: {
    words: string[];
    typed: string[];
    /** The boxes that are filled in already. */
    fixed: Map<number, 'GIVEN' | 'REVEALED'>;
    /** The box being typed in, also while the focus is on a button. */
    active: number;
    autoFocus: boolean;
    readOnly: boolean;
    onChange: (typed: string[]) => void;
    onActive: (index: number) => void;
    onFinish: () => void;
    onReveal: () => void;
}) {
    const t = useTranslations('practice.dictation');
    const inputs = useRef<(HTMLInputElement | null)[]>([]);
    const boxes = { words, typed, fixed: new Set(fixed.keys()) };

    const moved = useRef(false);
    const group = useRef<HTMLDivElement>(null);
    const grab = useRef(autoFocus);
    useEffect(() => {
        const { activeElement } = document;
        // A box that was opened or given takes the focus with it. A button keeps its own.
        const free =
            activeElement === document.body ||
            group.current!.contains(activeElement);
        if (grab.current || (moved.current && free))
            inputs.current[active]?.focus();
        grab.current = false;
        moved.current = true;
    }, [active]);

    function statusOf(i: number): WordStatus | undefined {
        const known = fixed.get(i);
        if (known) return known;
        if (!normalize(typed[i])) return undefined;
        if (normalize(typed[i]) === normalize(words[i])) return 'CORRECT';
        // Not judged before it is finished.
        return i === active ? undefined : 'WRONG';
    }
    function move(next: { typed: string[]; at: number }) {
        onChange(next.typed);
        onActive(next.at);
    }

    return (
        <div ref={group} className="flex flex-wrap gap-2">
            {words.map((word, i) => {
                const status = statusOf(i);
                if (fixed.has(i))
                    return (
                        <WordTile key={i} status={status}>
                            <span lang="en">{word}</span>
                            <span className="sr-only">
                                {' '}
                                ({t(fixed.get(i)!)})
                            </span>
                        </WordTile>
                    );
                const dots = '•'.repeat(normalize(word).length);
                return (
                    <WordTile
                        key={i}
                        status={status}
                        className={cn(
                            'focus-within:bg-card focus-within:ring-primary focus-within:ring-2',
                            status === 'WRONG' && 'line-through decoration-2',
                        )}
                    >
                        {/* As wide as the text in it, and never narrower than the word. */}
                        <span
                            aria-hidden="true"
                            data-text={typed[i]}
                            className="invisible col-start-1 row-start-1 h-7 min-w-4 whitespace-pre before:content-[attr(data-text)]"
                        />
                        <span
                            aria-hidden="true"
                            data-text={dots}
                            className="invisible col-start-1 row-start-1 h-7 whitespace-pre before:content-[attr(data-text)]"
                        />
                        <input
                            ref={(input) => {
                                inputs.current[i] = input;
                            }}
                            lang="en"
                            size={1}
                            aria-label={[
                                t('box', {
                                    number: i + 1,
                                    total: words.length,
                                }),
                                status && t(status),
                            ]
                                .filter(Boolean)
                                .join(', ')}
                            aria-invalid={status === 'WRONG'}
                            placeholder={dots}
                            // The browser must not correct what was heard.
                            spellCheck={false}
                            autoCorrect="off"
                            autoCapitalize="off"
                            autoComplete="off"
                            enterKeyHint="done"
                            data-active={i === active || undefined}
                            readOnly={readOnly}
                            value={typed[i]}
                            onFocus={() => onActive(i)}
                            onChange={({ target, nativeEvent }) => {
                                const { data, isComposing } =
                                    nativeEvent as InputEvent;
                                const { value } = target;
                                // Nothing moves before the input method has finished the word.
                                if (isComposing || !endsWord(value))
                                    onChange(
                                        typed.with(i, value.slice(0, 100)),
                                    );
                                else if (data?.length === 1)
                                    move(endWord(boxes, i, value));
                                else move(spread(boxes, i, value));
                            }}
                            onCompositionEnd={({ currentTarget }) => {
                                if (endsWord(currentTarget.value))
                                    move(spread(boxes, i, currentTarget.value));
                            }}
                            onPaste={(event) => {
                                // An <input> would join the lines of the text.
                                const text =
                                    event.clipboardData.getData('text');
                                if (readOnly || !/\s|\p{Pd}/u.test(text.trim()))
                                    return;
                                event.preventDefault();
                                move(spread(boxes, i, text.trim()));
                            }}
                            onKeyDown={(event) => {
                                // Vietnamese input methods use these keys themselves.
                                if (event.nativeEvent.isComposing || readOnly)
                                    return;
                                const { key, currentTarget: input } = event;
                                const caret =
                                    input.selectionStart === input.selectionEnd
                                        ? input.selectionStart
                                        : null;
                                let next = i;
                                if (key === 'Enter' && !event.shiftKey) {
                                    event.preventDefault();
                                    if (event.ctrlKey || event.metaKey)
                                        onReveal();
                                    else if (!event.repeat) onFinish();
                                    return;
                                }
                                if (
                                    event.shiftKey ||
                                    event.ctrlKey ||
                                    event.metaKey ||
                                    event.altKey
                                )
                                    return;
                                if (
                                    (key === 'Backspace' && !input.value) ||
                                    (key === 'ArrowLeft' && caret === 0)
                                )
                                    next = nextBox(boxes, i, -1);
                                else if (
                                    key === 'ArrowRight' &&
                                    caret === input.value.length
                                )
                                    next = nextBox(boxes, i);
                                if (next === i) return;
                                event.preventDefault();
                                onActive(next);
                            }}
                            className="placeholder:text-muted-foreground col-start-1 row-start-1 h-7 w-full min-w-0 bg-transparent text-center outline-none"
                        />
                    </WordTile>
                );
            })}
        </div>
    );
}
