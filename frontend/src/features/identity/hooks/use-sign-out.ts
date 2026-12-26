import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { writeLocaleCookie } from '@/i18n/locale';
import {
    closeRoomConnections,
    useRoomFeatures,
} from '@/lib/rooms/use-room-features';
import { signOut } from '../api/auth';
import { useToast } from './use-toast';

export const sessionChannel = 'bandup.session';

type Farewell = 'signedOut' | 'signedOutEverywhere';
const farewellKey = 'bandup.farewell';

/** Forgets the user in this tab, tells the other tabs and shows the sign-in page. */
export function leaveAccount(farewell: Farewell) {
    sessionStorage.setItem(farewellKey, farewell);
    writeLocaleCookie(null);
    if (typeof BroadcastChannel !== 'undefined') {
        const channel = new BroadcastChannel(sessionChannel);
        channel.postMessage('ended');
        channel.close();
    }
    location.replace('/auth/login');
}

/** Leaving reloads the page, so the sign-in page is the one to confirm it. */
export function useFarewell() {
    const toast = useToast();
    useEffect(() => {
        // The toaster starts listening after this effect.
        const timer = setTimeout(() => {
            const farewell = sessionStorage.getItem(farewellKey);
            sessionStorage.removeItem(farewellKey);
            if (farewell) toast.success(farewell as Farewell);
        });
        return () => clearTimeout(timer);
    }, [toast]);
}

export function useSignOut() {
    const queries = useQueryClient();
    const toast = useToast();
    const { rooms } = useRoomFeatures();
    return async () => {
        try {
            // Spring notices the end of a session within a minute; this is at once.
            if (rooms) await closeRoomConnections().catch(() => {});
            await signOut();
            queries.clear();
            leaveAccount('signedOut');
        } catch (error) {
            toast.error(error);
        }
    };
}
