'use client';

import { useEffect, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { Bu } from '@/components/bu';
import { ErrorScreen } from '@/components/error-screen';
import { writeLocaleCookie } from '@/i18n/locale';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import { useWorkspacePreferences } from '@/lib/stores/workspace-preferences';
import { AccountContext } from '@/lib/auth/use-account';
import { useProfile, useSession } from '../hooks/use-identity';
import { sessionChannel } from '../hooks/use-sign-out';

/** Shows its children to a signed-in user only, and leaves as soon as the session ends. */
export function SessionGate({ children }: { children: ReactNode }) {
    const { data: session, error, refetch } = useSession();
    const message = useErrorMessage();
    // Here rather than in the sidebar, so it is folded by the time it shows.
    useEffect(() => void useWorkspacePreferences.persist.rehydrate(), []);
    useEffect(() => {
        if (session === null) {
            writeLocaleCookie(null);
            location.replace('/auth/login');
            return;
        }
        const check = () => void refetch();
        window.addEventListener('pageshow', check);
        const channel =
            typeof BroadcastChannel !== 'undefined'
                ? new BroadcastChannel(sessionChannel)
                : null;
        if (channel) channel.onmessage = check;
        return () => {
            channel?.close();
            window.removeEventListener('pageshow', check);
        };
    }, [session, refetch]);

    // Home is the landing page here: everything behind this gate would fail the same way.
    // A later check that fails must not take the page away: someone may be taking a test.
    if (error && !session)
        return <ErrorScreen text={message(error)} home="/" />;
    if (!session) return <Loading />;
    return (
        <WithProfile key={session.id} session={session}>
            {children}
        </WithProfile>
    );
}

function WithProfile({
    session,
    children,
}: {
    session: NonNullable<ReturnType<typeof useSession>['data']>;
    children: ReactNode;
}) {
    const { data: profile, error } = useProfile();
    const message = useErrorMessage();
    if (error && !profile)
        return <ErrorScreen text={message(error)} home="/" />;
    if (!profile) return <Loading />;
    return (
        <AccountContext.Provider value={{ session, profile }}>
            {children}
        </AccountContext.Provider>
    );
}

/** Waits 250ms before it shows, so a quick answer does not flash. */
export function Loading() {
    const t = useTranslations('status');
    return (
        <div
            role="status"
            className="enter text-muted-foreground grid min-h-svh place-content-center justify-items-center gap-3 font-semibold [--i:5]"
        >
            <Bu className="size-32" />
            {t('loading')}
        </div>
    );
}
