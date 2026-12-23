'use client';

import { Menu } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { useSidebar } from '@/components/ui/sidebar';

/** A page inside WorkspaceShell: its title and content. */
export function Workspace({
    title,
    actions,
    children,
}: {
    title: string;
    actions?: ReactNode;
    children: ReactNode;
}) {
    const t = useTranslations('identity');
    const { setOpenMobile } = useSidebar();
    return (
        <div className="mx-auto grid w-full max-w-5xl min-w-0 content-start gap-6 px-4 py-6 md:px-8 md:py-8">
            <header className="flex flex-wrap items-center gap-x-2 gap-y-3">
                <Button
                    variant="ghost"
                    size="icon"
                    className="-ml-2 md:hidden"
                    aria-label={t('openSidebar')}
                    onClick={() => setOpenMobile(true)}
                >
                    <Menu className="size-5" />
                </Button>
                <h1 className="text-3xl md:text-4xl">{title}</h1>
                {actions && (
                    <div className="ml-auto flex flex-wrap gap-2">
                        {actions}
                    </div>
                )}
            </header>
            {children}
        </div>
    );
}
