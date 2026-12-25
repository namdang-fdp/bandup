import { ChevronLeft, ChevronRight, ListChecks } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useRef, useState, type ReactNode } from 'react';
import { useExamText } from '@/components/exam/exam-labels';
import { Button } from '@/components/ui/button';
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetTitle,
    SheetTrigger,
} from '@/components/ui/sheet';
import { cn } from '@/lib/utils';
import type { PaperSection } from '../api/attempts';
import type { Mark } from '../utils/marks';
import { questionsOf, type Item } from '../utils/questions';

export type Look = 'answered' | Mark;

/** Each differs in shape too, for people who do not see the colours. */
export const lookStyles: Record<Look, string> = {
    answered: 'border-transparent bg-brand-soft text-brand-text',
    blank: 'bg-card',
    ungraded: 'border-transparent bg-muted text-muted-foreground',
    graded: 'border-transparent bg-skill-writing-soft text-skill-writing',
    right: 'border-transparent bg-success-soft text-success',
    wrong: 'border-destructive bg-destructive-soft line-through decoration-destructive decoration-2',
    partly: 'border-dashed border-warning bg-warning-soft text-warning',
};

type Marks = {
    /** The question that is being looked at. */
    current?: string;
    looks: Map<string, Look>;
    flagged?: Set<string>;
};

/** Question numbers that lead to their questions. */
export function Numbers({
    items,
    current,
    looks: marks,
    flagged,
    onPick,
    hrefOf,
}: Marks & {
    items: Item[];
    onPick?: (id: string) => void;
    /** Makes them links to another page. */
    hrefOf?: (id: string) => string;
}) {
    const t = useTranslations('practice.attempt');
    return (
        <ul className="flex flex-wrap gap-1.5">
            {items.map(({ id, label }) => {
                const look = marks.get(id) ?? 'blank';
                const marked = flagged?.has(id);
                const props = {
                    // The look says what the number means, so no variant.
                    variant: null,
                    size: null,
                    'aria-current': id === current || undefined,
                    'aria-label': [
                        t('question', { label }),
                        t(`look.${look}`),
                        marked && t('flagged'),
                    ]
                        .filter(Boolean)
                        .join(', '),
                    className: cn(
                        'hover:border-ring relative h-11 min-w-11 rounded-md border-2 px-1.5 text-sm tabular-nums lg:h-9 lg:min-w-9 lg:pointer-coarse:h-11 lg:pointer-coarse:min-w-11',
                        lookStyles[look],
                        id === current &&
                            'border-primary ring-primary/25 border-solid ring-2',
                    ),
                };
                const children = (
                    <>
                        {label}
                        {marked && (
                            <span className="bg-warning ring-card absolute -top-1.5 -right-1.5 size-3.5 rounded-full ring-2" />
                        )}
                    </>
                );
                return (
                    <li key={id}>
                        {hrefOf ? (
                            <Button asChild {...props}>
                                <Link href={hrefOf(id)}>{children}</Link>
                            </Button>
                        ) : (
                            <Button onClick={() => onPick?.(id)} {...props}>
                                {children}
                            </Button>
                        )}
                    </li>
                );
            })}
        </ul>
    );
}

/** At the bottom of a paper. Phones open the numbers in a sheet. */
export function QuestionBar({
    sections,
    section,
    skips,
    onOpen,
    onSubmit,
    children,
    ...marks
}: Marks & {
    sections: PaperSection[];
    /** The part that is open. */
    section: PaperSection;
    /** Questions that previous and next pass over. */
    skips?: (id: string) => boolean;
    onOpen: (id: string) => void;
    /** Also offered at the end of the sheet. */
    onSubmit?: () => void;
    /** How far it is. */
    children?: ReactNode;
}) {
    const t = useTranslations('practice.attempt');
    const text = useExamText();
    const [open, setOpen] = useState(false);
    // The sheet gives the focus back as it closes, so going somewhere has to wait for that.
    const next = useRef<() => void>(undefined);
    const leaveFor = (go: () => void) => {
        next.current = go;
        setOpen(false);
    };
    const all = sections.flatMap(questionsOf);
    const own = questionsOf(section);
    const at = all.findIndex(({ id }) => id === marks.current);
    const several = new Set(sections.map(({ skill }) => skill)).size > 1;
    const step = (by: number, name: 'previous' | 'next', icon: ReactNode) => {
        let to = at + by;
        while (all[to] && skips?.(all[to].id)) to += by;
        return (
            <Button
                variant="outline"
                size="icon"
                aria-label={t(name)}
                disabled={!all[to]}
                onClick={() => onOpen(all[to].id)}
            >
                {icon}
            </Button>
        );
    };
    return (
        <nav
            aria-label={t('numbers')}
            className="bg-card flex items-center gap-3 border-t px-4 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] lg:px-6"
        >
            <div className="min-w-0 flex-1 max-lg:hidden">
                <Numbers {...marks} items={own} onPick={onOpen} />
            </div>
            <div className="text-muted-foreground text-right text-sm font-semibold tabular-nums max-lg:hidden">
                {children}
            </div>
            {step(-1, 'previous', <ChevronLeft aria-hidden="true" />)}
            <Sheet open={open} onOpenChange={setOpen}>
                <SheetTrigger asChild>
                    <Button
                        variant="ghost"
                        className="text-brand-text flex-1 lg:hidden"
                    >
                        <ListChecks aria-hidden="true" />
                        {all[at]
                            ? t('question', { label: all[at].label })
                            : t('numbers')}
                    </Button>
                </SheetTrigger>
                <SheetContent
                    side="bottom"
                    closeLabel={t('close')}
                    className="max-h-[85dvh] gap-5 overflow-y-auto rounded-t-3xl px-5 pt-5 pb-6"
                    onCloseAutoFocus={(event) => {
                        if (!next.current) return;
                        event.preventDefault();
                        next.current();
                        next.current = undefined;
                    }}
                >
                    <SheetTitle className="text-2xl">{t('numbers')}</SheetTitle>
                    {sections.map((part) => (
                        <div key={part.id} className="grid gap-2">
                            <h3 className="font-sans text-base font-extrabold">
                                {text.part(part.partCode, several)}
                            </h3>
                            <Numbers
                                {...marks}
                                items={questionsOf(part)}
                                onPick={(id) => leaveFor(() => onOpen(id))}
                            />
                        </div>
                    ))}
                    <SheetDescription asChild>
                        <div className="font-semibold">{children}</div>
                    </SheetDescription>
                    {onSubmit && (
                        <Button size="lg" onClick={() => leaveFor(onSubmit)}>
                            {t('submit')}
                        </Button>
                    )}
                </SheetContent>
            </Sheet>
            {step(1, 'next', <ChevronRight aria-hidden="true" />)}
        </nav>
    );
}
