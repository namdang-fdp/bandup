'use client';

import type { CSSProperties, ReactNode } from 'react';
import { Announcement } from '@/components/announcement';
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar';
import { useUnread } from '@/lib/notifications/use-unread';
import { useWorkspacePreferences } from '@/lib/stores/workspace-preferences';
import { WorkspaceSidebar } from './workspace-sidebar';

/** Stays mounted while pages change, so the sidebar can animate between them. */
export function WorkspaceShell({
    bell,
    children,
}: {
    /** Belongs to another feature, so the layout brings it. */
    bell?: ReactNode;
    children: ReactNode;
}) {
    // Here and not in the bell, which a phone only draws while its menu is open.
    useUnread({ watch: true });
    const { sidebarCollapsed, setSidebarCollapsed } = useWorkspacePreferences();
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
            <WorkspaceSidebar bell={bell} />
            <SidebarInset className="min-w-0">
                <Announcement />
                {children}
            </SidebarInset>
        </SidebarProvider>
    );
}
