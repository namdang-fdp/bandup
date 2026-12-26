import { NotificationBell } from '@/features/engagement/components/notification-bell';
import { OpenShell } from '@/features/identity/components/open-shell';
import { RoomElsewhere } from '@/features/room/components/room-elsewhere';
import { hasSessionCookie } from '@/lib/auth/session';

export default async function Layout({
    children,
}: {
    children: React.ReactNode;
}) {
    const signedIn = await hasSessionCookie();
    return (
        // Only named for whoever is signed in, so visitors do not download them.
        <OpenShell
            signedIn={signedIn}
            bell={signedIn && <NotificationBell />}
            dock={signedIn && <RoomElsewhere />}
        >
            {children}
        </OpenShell>
    );
}
