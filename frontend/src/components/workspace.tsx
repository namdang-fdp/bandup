'use client';

import { ArrowLeft, Menu } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { useSidebar } from '@/components/ui/sidebar';
import { useUnread } from '@/lib/notifications/use-unread';
import { cn } from '@/lib/utils';

/** A page inside WorkspaceShell: its title and content. */
export function Workspace({
    title,
    description,
    back,
    cover,
    actions,
    sticky = false,
    wide = false,
    children,
}: {
    title: string;
    description?: ReactNode;
    /** The list this page was opened from. */
    back?: { href: string; text: string };
    /** A Thumbnail of what the page is about. */
    cover?: ReactNode;
    actions?: ReactNode;
    /** Keeps the title and actions in sight on a long page. Phones have no room for that. */
    sticky?: boolean;
    /** For a page of many cards. */
    wide?: boolean;
    children: ReactNode;
}) {
    const t = useTranslations('identity');
    const { setOpenMobile } = useSidebar();
    const news = useTranslations('notifications');
    const unread = useUnread();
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
                <Button
                    variant="ghost"
                    size="icon"
                    className="relative -ml-2 md:hidden"
                    aria-label={
                        unread
                            ? `${t('openSidebar')}. ${news('titleUnread', { count: unread })}`
                            : t('openSidebar')
                    }
                    onClick={() => setOpenMobile(true)}
                >
                    <Menu className="size-5" />
                    {unread > 0 && (
                        <span className="bg-primary border-background absolute top-1 right-1 size-3 rounded-full border-2" />
                    )}
                </Button>
                {back && (
                    <Button
                        variant="ghost"
                        size="icon"
                        className="text-brand-text -ml-2"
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
                            back
                                ? 'text-2xl md:text-3xl'
                                : 'text-3xl md:text-4xl',
                        )}
                    >
                        {title}
                    </h1>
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
