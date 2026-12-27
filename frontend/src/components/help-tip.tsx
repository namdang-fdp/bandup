'use client';

import { CircleHelp } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRef, useState, type ReactNode } from 'react';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '@/components/ui/popover';
import { cn } from '@/lib/utils';

/** Milliseconds: the way from the mark to the text must not close it. */
const LEAVE = 160;

/** What people may want to know but do not have to read. Opens on hover, click and Enter. */
export function HelpTip({
    about,
    children,
    className,
}: {
    /** What it explains, for who cannot see what it stands next to. */
    about: string;
    children: ReactNode;
    className?: string;
}) {
    const t = useTranslations('content');
    const [open, setOpen] = useState(false);
    const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
    const hover = (on: boolean) => ({
        onPointerEnter: (event: React.PointerEvent) => {
            if (event.pointerType !== 'mouse') return;
            clearTimeout(timer.current);
            if (on) setOpen(true);
        },
        onPointerLeave: (event: React.PointerEvent) => {
            if (event.pointerType !== 'mouse') return;
            timer.current = setTimeout(() => setOpen(false), LEAVE);
        },
    });
    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
                <button
                    type="button"
                    aria-label={t('helpAbout', { about })}
                    className={cn(
                        'text-muted-foreground hover:text-brand-text focus-visible:ring-ring/50 relative inline-grid size-6 shrink-0 place-items-center rounded-full align-middle transition-colors outline-none after:absolute after:-inset-2.5 focus-visible:ring-[3px] print:hidden',
                        className,
                    )}
                    {...hover(true)}
                    // A click after the hover would close what was just opened.
                    onClick={(event) => {
                        if (open) event.preventDefault();
                    }}
                >
                    <CircleHelp aria-hidden className="size-[1.125rem]" />
                </button>
            </PopoverTrigger>
            <PopoverContent
                side="top"
                sideOffset={8}
                collisionPadding={12}
                // The page keeps its focus: this is only something to read.
                onOpenAutoFocus={(event) => event.preventDefault()}
                className="w-72 text-sm leading-relaxed font-semibold text-pretty"
                {...hover(false)}
            >
                {children}
            </PopoverContent>
        </Popover>
    );
}
