import { ChevronDown, NotebookPen } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from '@/components/ui/collapsible';
import {
    Sheet,
    SheetContent,
    SheetTitle,
    SheetTrigger,
} from '@/components/ui/sheet';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { useKeptSwitch } from '../hooks/use-kept-switch';
import { limits } from '../utils/reader';
import type { Reader } from './marked-passage';

/** Where an essay is planned. It is the scratch pad of the part, and no part of the answer. */
export function Outline({ reader }: { reader: Reader }) {
    const t = useTranslations('practice.reader');
    const [open, setOpen] = useKeptSwitch('outline', true);
    const { scratch } = reader.content;
    if (!reader.change)
        return (
            scratch.trim() && (
                <section
                    aria-label={t('outline')}
                    className="grid gap-2 border-t pt-4"
                >
                    <h3 className="font-heading text-lg font-extrabold">
                        {t('outline')}
                    </h3>
                    <p className="min-w-0 leading-relaxed font-medium break-words whitespace-pre-wrap">
                        {scratch}
                    </p>
                </section>
            )
        );
    return (
        <Collapsible
            open={open}
            onOpenChange={setOpen}
            className="grid gap-2 border-t pt-3 max-lg:hidden"
        >
            <CollapsibleTrigger className="group focus-visible:ring-ring/50 flex min-h-11 items-center justify-between gap-3 rounded-2xl font-extrabold outline-none focus-visible:ring-[3px]">
                <span className="flex items-center gap-2">
                    <NotebookPen aria-hidden="true" className="size-5" />
                    {t('outline')}
                </span>
                <ChevronDown
                    aria-hidden="true"
                    className="size-5 transition-transform group-data-[state=open]:rotate-180 motion-reduce:transition-none"
                />
            </CollapsibleTrigger>
            <CollapsibleContent>
                <OutlineField reader={reader} className="min-h-40" />
            </CollapsibleContent>
        </Collapsible>
    );
}

/** The same on a phone, from below, so the essay stays in sight. */
export function OutlineSheet({ reader }: { reader: Reader }) {
    const t = useTranslations('practice.reader');
    if (!reader.change) return null;
    return (
        <Sheet modal={false}>
            <SheetTrigger asChild>
                <Button variant="ghost" className="text-brand-text px-3">
                    <NotebookPen aria-hidden="true" />
                    {t('outline')}
                    {reader.content.scratch && (
                        <span className="bg-primary size-2 rounded-full" />
                    )}
                </Button>
            </SheetTrigger>
            <SheetContent
                side="bottom"
                closeLabel={t('close')}
                aria-describedby={undefined}
                onInteractOutside={(event) => event.preventDefault()}
                className="h-[50dvh] rounded-t-3xl p-4 pb-[max(1rem,env(safe-area-inset-bottom))] lg:hidden"
            >
                <SheetTitle className="font-heading py-1 text-xl font-extrabold">
                    {t('outline')}
                </SheetTitle>
                <OutlineField reader={reader} className="min-h-0 flex-1" />
            </SheetContent>
        </Sheet>
    );
}

function OutlineField({
    reader: { content, change },
    className,
}: {
    reader: Reader;
    className: string;
}) {
    const t = useTranslations('practice.reader');
    return (
        <Textarea
            aria-label={t('outline')}
            value={content.scratch}
            maxLength={limits.scratch}
            spellCheck={false}
            onChange={({ target: { value } }) =>
                change?.((now) => ({ ...now, scratch: value }))
            }
            className={cn(
                'resize-none text-base leading-relaxed font-medium',
                className,
            )}
        />
    );
}
