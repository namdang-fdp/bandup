import { getTranslations } from 'next-intl/server';
import { JoinPage } from '@/features/room/components/join-page';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('room.list'))('doorTitle') };
}

export default async function Page({
    params,
}: {
    params: Promise<{ code: string }>;
}) {
    return (
        <Texts
            names={['room.validation', 'room.list', 'room.form', 'room.report']}
        >
            <JoinPage code={(await params).code} />
        </Texts>
    );
}
