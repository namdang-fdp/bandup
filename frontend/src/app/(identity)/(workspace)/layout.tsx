import { redirect } from 'next/navigation';
import { SessionGate } from '@/features/identity/components/session-gate';
import { RoomLive } from '@/features/room/components/room-live';
import { hasSessionCookie } from '@/lib/auth/session';

export default async function Layout({
    children,
}: {
    children: React.ReactNode;
}) {
    if (!(await hasSessionCookie())) redirect('/auth/login');
    return (
        <SessionGate>
            <RoomLive>{children}</RoomLive>
        </SessionGate>
    );
}
