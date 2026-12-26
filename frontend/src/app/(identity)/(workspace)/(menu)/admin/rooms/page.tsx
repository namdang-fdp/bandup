import { getTranslations } from 'next-intl/server';
import { PermissionGate } from '@/features/identity/components/permission-gate';
import { AdminRooms } from '@/features/room/components/admin-rooms';

export async function generateMetadata() {
    return { title: (await getTranslations('room.admin'))('title') };
}

export default function Page() {
    return (
        <PermissionGate permission="room:moderate">
            <AdminRooms />
        </PermissionGate>
    );
}
