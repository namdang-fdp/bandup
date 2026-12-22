import { create } from 'zustand';
import { persist } from 'zustand/middleware';

type WorkspacePreferences = {
    sidebarCollapsed: boolean;
    setSidebarCollapsed: (collapsed: boolean) => void;
};

export const useWorkspacePreferences = create<WorkspacePreferences>()(
    persist(
        (set) => ({
            sidebarCollapsed: false,
            setSidebarCollapsed: (sidebarCollapsed) =>
                set({ sidebarCollapsed }),
        }),
        // The server cannot read localStorage: call persist.rehydrate() in an effect.
        { name: 'bandup.workspace-preferences', skipHydration: true },
    ),
);
