'use client';

import { useEffect, type CSSProperties, type ReactNode } from 'react';
import { Announcement } from '@/components/announcement';
import { Pulse } from '@/components/pulse';
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar';
import {
    AccountContext,
    isAdmin,
    OpenAccountContext,
} from '@/lib/auth/use-account';
import { useUnread } from '@/lib/notifications/use-unread';
import { useWorkspacePreferences } from '@/lib/stores/workspace-preferences';
import { useProfile, useSession } from '../hooks/use-identity';
import { WorkspaceSidebar } from './workspace-sidebar';

/** The page with its sidebar. Does not wait for the session: only the sidebar does. */
export function SignedInShell({
    fallback,
    bell,
    dock,
    children,
}: {
    /** For a cookie whose session is over. */
    fallback: ReactNode;
    bell?: ReactNode;
    dock?: ReactNode;
    children: ReactNode;
}) {
    const { data: session } = useSession();
    const { data: profile } = useProfile();
    useUnread({ watch: !!session });
    const { sidebarCollapsed, setSidebarCollapsed } = useWorkspacePreferences();
    useEffect(() => void useWorkspacePreferences.persist.rehydrate(), []);
    if (session === null) return fallback;
    const account = session && profile ? { session, profile } : undefined;
    return (
        <SidebarProvider
            open={!sidebarCollapsed}
            onOpenChange={(open) => setSidebarCollapsed(!open)}
            style={
                {
                    '--sidebar-width': '17.5rem',
                    '--sidebar-width-icon': '4.5rem',
                } as CSSProperties
            }
        >
            {account ? (
                <AccountContext.Provider value={account}>
                    <WorkspaceSidebar bell={bell} />
                </AccountContext.Provider>
            ) : (
                <div
                    aria-hidden
                    className="hidden w-(--sidebar-width) shrink-0 md:block"
                />
            )}
            <SidebarInset className="min-w-0">
                {account && (
                    <>
                        <Pulse />
                        <Announcement />
                    </>
                )}
                <OpenAccountContext.Provider value={account}>
                    {children}
                </OpenAccountContext.Provider>
                {account && !isAdmin(session) && (
                    <AccountContext.Provider value={account}>
                        {dock}
                    </AccountContext.Provider>
                )}
            </SidebarInset>
        </SidebarProvider>
    );
}
