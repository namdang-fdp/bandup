'use client';

import { MenuButton } from '@/components/menu-button';
import { useOpenAccount } from '@/lib/auth/use-account';

/** Opens the sidebar on a phone. Visitors have none. */
export function OpenMenu() {
    return useOpenAccount() ? <MenuButton /> : null;
}
