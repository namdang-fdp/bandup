import { createContext, useContext } from 'react';
import type { components } from '@/lib/api/schema';

export const AccountContext = createContext<{
    session: components['schemas']['Principal'];
    profile: components['schemas']['ProfileResponse'];
} | null>(null);

/** The signed-in user. Works only below SessionGate, which waits for both. */
export function useAccount() {
    const account = useContext(AccountContext);
    if (!account) throw new Error('useAccount needs SessionGate');
    return account;
}
