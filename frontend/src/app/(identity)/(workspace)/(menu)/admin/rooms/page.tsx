import { getTranslations } from 'next-intl/server';
import { PermissionGate } from '@/features/identity/components/permission-gate';
import { AdminRooms } from '@/features/room/components/admin-rooms';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('room.admin'))('title') };
}

export default function Page() {
    return (
        <Texts
            names={[
                'content.list',
                'room.form.privacies',
                'room.time',
                'room.report.reasons',
                'room.admin',
            ]}
        >
            <PermissionGate permission="room:moderate">
                <AdminRooms />
            </PermissionGate>
        </Texts>
    );
}
