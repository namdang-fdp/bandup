import { redirect } from 'next/navigation';
import { Pulse } from '@/components/pulse';
import { AdminOnly } from '@/features/identity/components/admin-only';
import { SessionGate } from '@/features/identity/components/session-gate';
import { RoomLive } from '@/features/room/components/room-live';
import { QueueLive } from '@/features/speaking/queue/queue-live';
import { liveTexts } from '@/i18n/text-groups';
import { Texts } from '@/i18n/texts';
import { hasSessionCookie } from '@/lib/auth/session';

export default async function Layout({
    children,
}: {
    children: React.ReactNode;
}) {
    if (!(await hasSessionCookie())) redirect('/auth/login');
    return (
        <Texts
            names={[
                ...liveTexts,
                'identity.openSidebar',
                'content.retry',
                'intro',
                'league.division',
                'league.line',
                'room.space.noises',
            ]}
        >
            <SessionGate>
                <Pulse />
                <AdminOnly>
                    <RoomLive>{children}</RoomLive>
                    <QueueLive />
                </AdminOnly>
            </SessionGate>
        </Texts>
    );
}
