'use client';

import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Intro, type IntroName } from '@/components/intro/intro';
import { MenuButton } from '@/components/menu-button';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/** A page inside WorkspaceShell: its title and content. */
export function Workspace({
    title,
    intro,
    description,
    back,
    cover,
    actions,
    sticky = false,
    wide = false,
    children,
}: {
    title: string;
    /** The feature this page introduces on the first visit. */
    intro?: IntroName;
    description?: ReactNode;
    /** The list this page was opened from. */
    back?: { href: string; text: string };
    /** A Thumbnail of what the page is about. */
    cover?: ReactNode;
    actions?: ReactNode;
    /** Keeps the title and actions in sight on a long page. Phones have no room for that. */
    sticky?: boolean;
    /** For shelves, grids of cards and dashboards. Text, forms and plain lists stay narrow, or their lines get too long. */
    wide?: boolean;
    children: ReactNode;
}) {
    return (
        <div
            className={cn(
                'mx-auto grid w-full min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-6 px-4 py-6 md:px-8 md:py-8',
                wide ? 'max-w-[90rem]' : 'max-w-5xl',
            )}
        >
            <header
                className={cn(
                    'flex flex-wrap items-center gap-x-2 gap-y-3',
                    sticky &&
                        'bg-background md:sticky md:top-0 md:z-30 md:-my-3 md:py-3',
                )}
            >
                <MenuButton />
                {back && (
                    <Button
                        variant="ghost"
                        size="icon"
                        className="text-brand-text -ml-2 print:hidden"
                        asChild
                    >
                        <Link href={back.href} aria-label={back.text}>
                            <ArrowLeft className="size-5" />
                        </Link>
                    </Button>
                )}
                {cover && <div className="mr-2">{cover}</div>}
                <div className="min-w-0 flex-1 basis-40">
                    <h1
                        className={cn(
                            'break-words',
                            intro && 'inline',
                            back
                                ? 'text-2xl md:text-3xl'
                                : 'text-3xl md:text-4xl',
                        )}
                    >
                        {title}
                    </h1>
                    {intro && <Intro name={intro} />}
                    {description && (
                        <p className="text-muted-foreground text-sm font-semibold">
                            {description}
                        </p>
                    )}
                </div>
                {actions && (
                    <div className="flex flex-wrap items-center gap-3 md:ml-auto">
                        {actions}
                    </div>
                )}
            </header>
            {children}
        </div>
    );
}
