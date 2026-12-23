import { createContext, useContext } from 'react';
import type { Profile, Session } from '../api/identity';

export const AccountContext = createContext<{
    session: Session;
    profile: Profile;
} | null>(null);

/** The signed-in user. Works only below SessionGate, which waits for both. */
export function useAccount() {
    const account = useContext(AccountContext);
    if (!account) throw new Error('useAccount needs SessionGate');
    return account;
}
