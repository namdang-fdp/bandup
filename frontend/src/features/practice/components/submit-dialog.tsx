import { useTranslations } from 'next-intl';
import { useRef } from 'react';
import { useExamText } from '@/components/exam/exam-labels';
import { FormError } from '@/components/form-error';
import {
    AlertDialog,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { MorphButton } from '@/components/ui/morph-button';
import type { PaperSection } from '../api/attempts';
import type { Answer } from '../utils/pending-answers';
import {
    countOf,
    questionsOf,
    shortEssays,
    type Item,
} from '../utils/questions';
import { Numbers, type Look } from './question-bar';

/** Says what is still missing before an attempt is submitted for good. */
export function SubmitDialog({
    open,
    onOpenChange,
    sections,
    looks,
    answers,
    flagged,
    busy,
    error,
    title,
    text,
    confirm,
    onOpen,
    onConfirm,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    sections: PaperSection[];
    looks: Map<string, Look>;
    answers: ReadonlyMap<string, Answer>;
    flagged: Set<string>;
    busy: boolean;
    error?: string;
    /** What is handed in, when it is not a whole attempt. */
    title?: string;
    text?: string;
    confirm?: string;
    onOpen: (id: string) => void;
    onConfirm: () => void;
}) {
    const t = useTranslations('practice.attempt');
    const start = useTranslations('practice.start');
    const names = useExamText();
    const picked = useRef<string>(undefined);
    const opener = useRef<HTMLElement>(null);
    const all = sections.flatMap(questionsOf);
    const blank = all.filter(({ id }) => looks.get(id) === 'blank');
    const short = shortEssays(sections, answers);
    const marked = all.filter(({ id }) => flagged.has(id));
    const list = (items: Item[]) => (
        <Listed
            items={items}
            sections={sections}
            looks={looks}
            flagged={flagged}
            onPick={(id) => {
                picked.current = id;
                onOpenChange(false);
            }}
        />
    );
    return (
        <AlertDialog
            open={open}
            onOpenChange={(next) => !busy && onOpenChange(next)}
        >
            <AlertDialogContent
                className="flex max-h-[85dvh] flex-col"
                // Radix only knows the way back to a trigger, and this has none.
                onOpenAutoFocus={() => {
                    opener.current = document.activeElement as HTMLElement;
                }}
                onCloseAutoFocus={(event) => {
                    event.preventDefault();
                    if (!picked.current) return opener.current?.focus();
                    onOpen(picked.current);
                    picked.current = undefined;
                }}
            >
                <AlertDialogHeader>
                    <AlertDialogTitle>
                        {title ?? t('sureTitle')}
                    </AlertDialogTitle>
                    <AlertDialogDescription>
                        {!blank.length && (
                            <>{t('complete', { count: countOf(all) })} </>
                        )}
                        {text ?? t('sureText')}
                        {!text &&
                            sections.some(
                                ({ skill }) => skill === 'WRITING',
                            ) && <> {start('writing')}</>}
                    </AlertDialogDescription>
                </AlertDialogHeader>
                {/* Forty numbers must not push the buttons off a phone. */}
                <div className="-mx-2 grid min-h-0 gap-5 overflow-y-auto px-2 empty:hidden">
                    {blank.length > 0 && (
                        <div className="grid gap-3">
                            <h3 className="font-sans text-base font-extrabold">
                                {t('missing', { count: countOf(blank) })}
                            </h3>
                            {list(blank)}
                        </div>
                    )}
                    {short.length > 0 && (
                        <ul className="grid gap-1.5 font-bold">
                            {short.map(({ id, partCode, count, least }) => (
                                <li key={id}>
                                    {t('short', {
                                        part: names.part(partCode, false),
                                        count,
                                        least,
                                    })}
                                </li>
                            ))}
                        </ul>
                    )}
                    {marked.length > 0 && (
                        <div className="grid gap-3">
                            <h3 className="font-sans text-base font-extrabold">
                                {t('flags', { count: countOf(marked) })}
                            </h3>
                            {list(marked)}
                        </div>
                    )}
                </div>
                <FormError>{error}</FormError>
                <AlertDialogFooter>
                    <AlertDialogCancel disabled={busy}>
                        {t('stay')}
                    </AlertDialogCancel>
                    <MorphButton
                        phase={busy ? 'busy' : 'idle'}
                        busyLabel={t('submitting')}
                        onClick={onConfirm}
                    >
                        {confirm ?? t('submit')}
                    </MorphButton>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}

/** Numbers start again with every skill, so each part is named when there are several. */
function Listed({
    items,
    sections,
    ...numbers
}: Omit<Parameters<typeof Numbers>[0], 'current'> & {
    sections: PaperSection[];
}) {
    const text = useExamText();
    if (sections.length === 1) return <Numbers items={items} {...numbers} />;
    const several = new Set(sections.map(({ skill }) => skill)).size > 1;
    return sections.map((section) => {
        const own = items.filter(({ group }) => section.groups.includes(group));
        return (
            own.length > 0 && (
                <div key={section.id} className="grid gap-1.5">
                    <p className="text-muted-foreground text-sm font-semibold">
                        {text.part(section.partCode, several)}
                    </p>
                    <Numbers items={own} {...numbers} />
                </div>
            )
        );
    });
}
