'use client';

import { Menu } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { useSidebar } from '@/components/ui/sidebar';
import { useUnread } from '@/lib/notifications/use-unread';

/** Opens the sidebar on a phone. A dot says that there are unread notifications in it. */
export function MenuButton() {
    const t = useTranslations('identity');
    const news = useTranslations('notifications');
    const { setOpenMobile } = useSidebar();
    const unread = useUnread();
    return (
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
    );
}
