import { useSyncExternalStore } from 'react';
import { vi } from 'vitest';

/**
 * Stands in for next/navigation, with the address of jsdom:
 * vi.mock('next/navigation', () => import('../../navigation'));
 */
const listeners = new Set<() => void>();
const go = (href: string) => {
    history.replaceState(null, '', href);
    listeners.forEach((listener) => listener());
};
export const router = {
    push: vi.fn(go),
    replace: vi.fn(go),
};
const useAddress = <T>(read: () => T) =>
    useSyncExternalStore((listener) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
    }, read);

export const useRouter = () => router;
export const usePathname = () => useAddress(() => location.pathname);
export const useSearchParams = () =>
    new URLSearchParams(useAddress(() => location.search));
export const notFound = vi.fn(() => {
    throw new Error('not found');
});
