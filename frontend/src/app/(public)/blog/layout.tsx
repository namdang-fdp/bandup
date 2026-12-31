import { NotificationBell } from '@/features/engagement/components/notification-bell';
import { OpenShell } from '@/features/identity/components/open-shell';
import { RoomElsewhere } from '@/features/room/components/room-elsewhere';
import { QueueLive } from '@/features/speaking/queue/queue-live';
import { liveTexts, sidebarTexts } from '@/i18n/text-groups';
import { Texts } from '@/i18n/texts';
import { hasSessionCookie } from '@/lib/auth/session';

export default async function Layout({
    children,
}: {
    children: React.ReactNode;
}) {
    const signedIn = await hasSessionCookie();
    const shell = (
        // Only named for whoever is signed in, so visitors do not download them.
        <OpenShell
            signedIn={signedIn}
            bell={signedIn && <NotificationBell />}
            dock={
                signedIn && (
                    <>
                        <RoomElsewhere />
                        <QueueLive />
                    </>
                )
            }
        >
            {children}
        </OpenShell>
    );
    return (
        <Texts
            names={[
                'blog.signIn',
                'blog.signUp',
                'identity.openSidebar',
                'notifications.titleUnread',
            ]}
        >
            {signedIn ? (
                <Texts names={[...liveTexts, ...sidebarTexts]}>{shell}</Texts>
            ) : (
                shell
            )}
        </Texts>
    );
}
