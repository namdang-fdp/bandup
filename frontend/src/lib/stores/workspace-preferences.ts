import { create } from 'zustand';
import { persist } from 'zustand/middleware';

type WorkspacePreferences = {
    sidebarCollapsed: boolean;
    setSidebarCollapsed: (collapsed: boolean) => void;
    /** Groups of the menu the learner folded away. */
    closedGroups: string[];
    toggleGroup: (key: string) => void;
    /** The announcement that was closed last. */
    closedNotice: string | null;
    closeNotice: (id: string) => void;
};

export const useWorkspacePreferences = create<WorkspacePreferences>()(
    persist(
        (set) => ({
            sidebarCollapsed: false,
            setSidebarCollapsed: (sidebarCollapsed) =>
                set({ sidebarCollapsed }),
            closedGroups: [],
            toggleGroup: (key) =>
                set(({ closedGroups }) => ({
                    closedGroups: closedGroups.includes(key)
                        ? closedGroups.filter((one) => one !== key)
                        : [...closedGroups, key],
                })),
            closedNotice: null,
            closeNotice: (closedNotice) => set({ closedNotice }),
        }),
        // The server cannot read localStorage: call persist.rehydrate() in an effect.
        { name: 'bandup.workspace-preferences', skipHydration: true },
    ),
);
