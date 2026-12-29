import { Keyboard } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRef, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

export function Keycap({
    className,
    children,
}: {
    className?: string;
    children: ReactNode;
}) {
    return (
        <kbd
            className={cn(
                'bg-muted rounded-md border px-1.5 py-0.5 font-sans text-xs font-bold',
                className,
            )}
        >
            {children}
        </kbd>
    );
}

/** The key of a button, on the button. Its aria-keyshortcuts says it to a screen reader. */
export function ButtonKey({ children }: { children: string }) {
    return (
        <kbd
            aria-hidden="true"
            className="bg-card text-foreground rounded-md border px-1.5 py-0.5 font-sans text-xs pointer-coarse:hidden"
        >
            {children}
        </kbd>
    );
}

/** The button that opens the table of keys, and the table. */
export function Shortcuts({
    speaks,
    timed,
    open,
    onOpenChange,
}: {
    speaks: boolean;
    timed: boolean;
    open: boolean;
    onOpenChange: (open: boolean) => void;
}) {
    const t = useTranslations('practice.shortcuts');
    const space = useTranslations('practice.dictation')('keySpace');
    const before = useRef<Element>(null);
    const rows = [
        !speaks && [space, t('word')],
        !speaks && ['Ctrl + Enter', t('reveal')],
        !speaks && ['Enter', t('finish')],
        !speaks && ['R', t('redo')],
        speaks && ['R', t('speak')],
        timed && ['Shift + Enter', t('replay')],
        timed && ['Esc', t('play')],
        ['Alt + ↓', t('next')],
        ['Alt + ↑', t('previous')],
        ['?', t('table')],
    ].filter((row) => !!row);
    return (
        <>
            <Button
                variant="ghost"
                size="icon"
                aria-label={t('title')}
                title={t('title')}
                aria-haspopup="dialog"
                aria-keyshortcuts="?"
                // Whoever is typing gets back to the word.
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => onOpenChange(true)}
                className="shrink-0 pointer-coarse:hidden"
            >
                <Keyboard aria-hidden="true" className="size-5" />
            </Button>
            <Dialog open={open} onOpenChange={onOpenChange}>
                <DialogContent
                    closeLabel={t('close')}
                    onOpenAutoFocus={() => {
                        before.current = document.activeElement;
                    }}
                    onCloseAutoFocus={(event) => {
                        event.preventDefault();
                        if (before.current instanceof HTMLElement)
                            before.current.focus();
                    }}
                >
                    <DialogHeader>
                        <DialogTitle>{t('title')}</DialogTitle>
                        <DialogDescription>{t('text')}</DialogDescription>
                    </DialogHeader>
                    <dl className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-3 font-semibold">
                        {rows.map(([key, does]) => (
                            <div key={key} className="contents">
                                <dt>
                                    <Keycap>{key}</Keycap>
                                </dt>
                                <dd>{does}</dd>
                            </div>
                        ))}
                    </dl>
                </DialogContent>
            </Dialog>
        </>
    );
}
