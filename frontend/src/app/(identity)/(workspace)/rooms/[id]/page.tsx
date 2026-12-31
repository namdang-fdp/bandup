import { getTranslations } from 'next-intl/server';
import { RoomPage } from '@/features/room/components/room-page';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('room.list'))('title') };
}

export default async function Page({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    return (
        <Texts
            names={[
                'room.validation',
                'room.list.title',
                'room.form',
                'room.page',
                'room.tasks',
                'room.people',
                'room.chat',
                'room.space',
                'room.invite',
                'room.settings',
                'room.call',
                'room.time',
                'room.plans',
                'room.ranking',
                'room.report',
            ]}
        >
            <RoomPage id={(await params).id} />
        </Texts>
    );
}
