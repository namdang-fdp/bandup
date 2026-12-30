import { NotebookPen, TextCursor, WholeWord } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import {
    Sheet,
    SheetContent,
    SheetTitle,
    SheetTrigger,
} from '@/components/ui/sheet';
import { Textarea } from '@/components/ui/textarea';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import { limits } from '../utils/reader';
import type { Reader } from './marked-passage';

/** What works on the whole passage: the caret, the words of its deck and the scratch pad. */
export function ReadingTools({
    reader: { content, change, deck },
    caret,
    onCaret,
}: {
    reader: Reader;
    caret: boolean;
    onCaret: (on: boolean) => void;
}) {
    const t = useTranslations('practice.reader');
    const [open, setOpen] = useState(false);
    const pad = !!change || !!content.scratch;
    if (!pad && !deck?.words.length) return null;
    return (
        <div className="bg-card flex shrink-0 rounded-full border shadow-sm">
            {change && <CaretButton caret={caret} onCaret={onCaret} />}
            {!!deck?.words.length && (
                <Button
                    variant="ghost"
                    aria-pressed={deck.on}
                    onClick={() => deck.onChange(!deck.on)}
                    className="aria-pressed:bg-brand-soft aria-pressed:text-brand-text rounded-full px-3 font-bold"
                >
                    <WholeWord aria-hidden="true" className="size-5" />
                    {t('vocabulary')}
                </Button>
            )}
            {/* Not modal: notes are taken with the passage in sight. */}
            {pad && (
                <Sheet modal={false} open={open} onOpenChange={setOpen}>
                    <Named label={t('scratch')}>
                        <SheetTrigger asChild>
                            <Button
                                variant="ghost"
                                size="icon"
                                aria-label={t('scratch')}
                                className="relative"
                            >
                                <NotebookPen
                                    aria-hidden="true"
                                    className="size-5"
                                />
                                {content.scratch && (
                                    <span className="bg-primary absolute top-2 right-2 size-2 rounded-full" />
                                )}
                            </Button>
                        </SheetTrigger>
                    </Named>
                    <SheetContent
                        closeLabel={t('close')}
                        aria-describedby={undefined}
                        onInteractOutside={(event) => event.preventDefault()}
                        className="p-4"
                    >
                        <SheetTitle className="font-heading py-1 text-xl font-extrabold">
                            {t('scratch')}
                        </SheetTitle>
                        <Textarea
                            aria-label={t('scratch')}
                            value={content.scratch}
                            readOnly={!change}
                            maxLength={limits.scratch}
                            spellCheck={false}
                            onChange={({ target: { value } }) =>
                                change?.((now) => ({ ...now, scratch: value }))
                            }
                            className="min-h-0 flex-1 resize-none text-base leading-relaxed"
                        />
                    </SheetContent>
                </Sheet>
            )}
        </div>
    );
}

/** Moves through the text with the arrow keys. A phone has none. */
export function CaretButton({
    caret,
    onCaret,
}: {
    caret: boolean;
    onCaret: (on: boolean) => void;
}) {
    const t = useTranslations('practice.reader');
    return (
        <Named label={t('caret')}>
            <Button
                variant="ghost"
                size="icon"
                aria-label={t('caret')}
                aria-pressed={caret}
                onClick={() => onCaret(!caret)}
                className="aria-pressed:bg-brand-soft aria-pressed:text-brand-text max-lg:hidden"
            >
                <TextCursor aria-hidden="true" className="size-5" />
            </Button>
        </Named>
    );
}

function Named({ label, children }: { label: string; children: ReactNode }) {
    return (
        <Tooltip>
            <TooltipTrigger asChild>{children}</TooltipTrigger>
            <TooltipContent>{label}</TooltipContent>
        </Tooltip>
    );
}
