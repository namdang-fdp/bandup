import { getTranslations } from 'next-intl/server';
import { RoomsPage } from '@/features/room/components/rooms-page';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('room.list'))('title') };
}

export default function Page() {
    return (
        <Texts
            names={['room.validation', 'room.list', 'room.form', 'room.report']}
        >
            <RoomsPage />
        </Texts>
    );
}
