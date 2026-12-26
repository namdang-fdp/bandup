'use client';

import { Menu } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { useSidebar } from '@/components/ui/sidebar';
import { useOpenAccount } from '@/lib/auth/use-account';

/** Opens the sidebar on a phone. Visitors have none. */
export function OpenMenu() {
    return useOpenAccount() ? <MenuButton /> : null;
}

function MenuButton() {
    const t = useTranslations('identity');
    const { setOpenMobile } = useSidebar();
    return (
        <Button
            variant="ghost"
            size="icon"
            className="-ml-2 md:hidden"
            aria-label={t('openSidebar')}
            onClick={() => setOpenMobile(true)}
        >
            <Menu className="size-5" />
        </Button>
    );
}
