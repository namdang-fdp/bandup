// @vitest-environment jsdom
import { expect, it } from 'vitest';
import { useWorkspacePreferences } from '@/lib/stores/workspace-preferences';

const key = 'bandup.workspace-preferences';

it('restores the saved sidebar state only when asked', async () => {
    localStorage.setItem(
        key,
        JSON.stringify({ state: { sidebarCollapsed: true }, version: 0 }),
    );
    expect(useWorkspacePreferences.getState().sidebarCollapsed).toBe(false);

    await useWorkspacePreferences.persist.rehydrate();
    expect(useWorkspacePreferences.getState().sidebarCollapsed).toBe(true);
});

it('saves a change', () => {
    useWorkspacePreferences.getState().setSidebarCollapsed(false);
    expect(JSON.parse(localStorage.getItem(key)!).state).toEqual({
        sidebarCollapsed: false,
        closedGroups: [],
        closedNotice: null,
    });
});

it('remembers which groups of the menu are closed', () => {
    const { toggleGroup } = useWorkspacePreferences.getState();
    toggleGroup('words');
    toggleGroup('exam');
    toggleGroup('words');
    expect(JSON.parse(localStorage.getItem(key)!).state.closedGroups).toEqual([
        'exam',
    ]);
});
