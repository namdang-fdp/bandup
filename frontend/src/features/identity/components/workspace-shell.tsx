'use client';

import type { CSSProperties, ReactNode } from 'react';
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar';
import { useWorkspacePreferences } from '@/lib/stores/workspace-preferences';
import { WorkspaceSidebar } from './workspace-sidebar';

/** Stays mounted while pages change, so the sidebar can animate between them. */
export function WorkspaceShell({ children }: { children: ReactNode }) {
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
            <WorkspaceSidebar />
            <SidebarInset className="min-w-0">{children}</SidebarInset>
        </SidebarProvider>
    );
}
