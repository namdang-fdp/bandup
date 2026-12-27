import { createContext, useContext } from 'react';
import type { components } from '@/lib/api/schema';

type Account = {
    session: components['schemas']['Principal'];
    profile: components['schemas']['ProfileResponse'];
};

export const AccountContext = createContext<Account | null>(null);

/** The signed-in user. Works only below SessionGate, which waits for both. */
export function useAccount() {
    const account = useContext(AccountContext);
    if (!account) throw new Error('useAccount needs SessionGate');
    return account;
}

/**
 * Administrators only manage: they have their own menu and no learner pages. True as well while they
 * have to sign in again, when they have no permission left.
 */
export const isAdmin = (session: Account['session'] | null | undefined) =>
    !!session?.adminAccess && session.adminAccess !== 'NONE';

/** Set around pages that are open to visitors: null for one, undefined until it is known. */
export const OpenAccountContext = createContext<Account | null | undefined>(
    undefined,
);

/**
 * For parts that also show to visitors: null for a visitor, undefined until it is known who is
 * reading.
 */
export function useOpenAccount() {
    const open = useContext(OpenAccountContext);
    return useContext(AccountContext) ?? open;
}
