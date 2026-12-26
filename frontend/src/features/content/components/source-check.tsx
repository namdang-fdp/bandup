import { Check, ChevronRight, FileSearch, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import { useExamText } from '@/components/exam/exam-labels';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from '@/components/ui/collapsible';
import { cn } from '@/lib/utils';
import type { SourceMark, TestSource } from '../api/ai-imports';
import { place } from '../utils/marks';
import type { TestForm } from '../utils/test-form';

/** After AI copied or wrote a test: every place a person has to look at, and the way to the original. */
export function SourceCheck({
    source,
    open,
    onToggle,
    reveal,
}: {
    source: TestSource;
    /** The original is on screen. */
    open?: boolean;
    /** Without it there is no original: AI wrote the test itself. */
    onToggle?: () => void;
    reveal: (path: string) => void;
}) {
    const t = useTranslations('content.origin');
    const generated = useTranslations('content.generate.review');
    const describe = useMarkText();
    const { control } = useFormContext<TestForm>();
    // Moves with the test: parts and questions come and go while somebody writes.
    const places = useWatch({
        control,
        compute: (form: TestForm) => place(source.marks, form),
    });
    const [seen, see] = useState<string[]>([]);
    // There the "original" text is what AI saw, so only a person can compare it with the picture.
    const scanned = source.files.some(({ pages }) =>
        pages.some(({ scan }) => scan),
    );
    const left = places.filter(({ key }) => !seen.includes(key)).length;
    return (
        <Card className="gap-3 px-5 py-4">
            <div className="flex flex-wrap items-center gap-3">
                <div className="min-w-0 flex-1 basis-64">
                    <h2 className="text-lg">
                        {onToggle ? t('title') : generated('title')}
                    </h2>
                    <p className="text-muted-foreground text-sm font-semibold">
                        {(onToggle ? t : generated)(
                            source.marks.length ? 'text' : 'clean',
                        )}
                        {scanned && ` ${t('scanned')}`}
                    </p>
                </div>
                {onToggle && (
                    <Button
                        type="button"
                        variant="outline"
                        aria-expanded={open}
                        onClick={onToggle}
                    >
                        {open ? <X /> : <FileSearch />}
                        {t(open ? 'close' : 'open')}
                    </Button>
                )}
            </div>
            {places.length > 0 && (
                <Collapsible defaultOpen className="grid gap-2">
                    <CollapsibleTrigger className="group focus-visible:ring-ring/50 flex items-center gap-1.5 justify-self-start rounded-lg font-extrabold outline-none focus-visible:ring-[3px]">
                        <ChevronRight
                            aria-hidden
                            className="size-4 transition-transform group-data-[state=open]:rotate-90"
                        />
                        {t('count', { count: left })}
                    </CollapsibleTrigger>
                    <CollapsibleContent>
                        <ul
                            aria-label={t('marks')}
                            className="grid max-h-64 gap-1 overflow-y-auto p-1"
                        >
                            {places.map(({ key, path, mark }) => {
                                const done = seen.includes(key);
                                const { where, what } = describe(mark);
                                return (
                                    <li key={key}>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                if (!done)
                                                    see((all) => [...all, key]);
                                                reveal(path);
                                            }}
                                            className="hover:bg-accent focus-visible:ring-ring/50 flex w-full min-w-0 items-start gap-2 rounded-xl px-2.5 py-2 text-left outline-none focus-visible:ring-[3px]"
                                        >
                                            <span
                                                className={cn(
                                                    'min-w-0 flex-1 break-words',
                                                    done &&
                                                        'text-muted-foreground',
                                                )}
                                            >
                                                <strong className="font-extrabold">
                                                    {where}
                                                </strong>
                                                <br />
                                                {what}
                                            </span>
                                            {done && (
                                                <span className="text-success mt-1">
                                                    <Check
                                                        aria-hidden
                                                        className="size-4"
                                                    />
                                                    <span className="sr-only">
                                                        {t('seen')}
                                                    </span>
                                                </span>
                                            )}
                                        </button>
                                    </li>
                                );
                            })}
                        </ul>
                    </CollapsibleContent>
                </Collapsible>
            )}
        </Card>
    );
}

/** "Đọc · Bài đọc 1, câu 12" and what is the matter there. */
export function useMarkText() {
    const t = useTranslations('content.origin');
    const text = useExamText();
    return ({ code, partCode, group, question, text: words }: SourceMark) => ({
        where: [
            text.part(partCode),
            question !== null
                ? t('question', { number: question })
                : group !== null && t('group', { number: group + 1 }),
        ]
            .filter(Boolean)
            .join(', '),
        what: t(`mark.${code}`, { text: words ?? '' }),
    });
}
