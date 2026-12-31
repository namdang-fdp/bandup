import { getTranslations } from 'next-intl/server';
import { AlonePage } from '@/features/room/components/alone-page';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('room.alone'))('title') };
}

export default function Page() {
    return (
        <Texts
            names={[
                'room.validation',
                'room.page.close',
                'room.tasks',
                'room.space',
                'room.alone',
            ]}
        >
            <AlonePage />
        </Texts>
    );
}
