import { getTranslations } from 'next-intl/server';
import { Room } from '@/features/speaking/components/room';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('speaking'))('title') };
}

export default async function Page({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    return (
        <Texts
            names={[
                'content.helpAbout',
                'speaking.title',
                'speaking.mic',
                'speaking.room',
            ]}
        >
            <Room {...await params} />
        </Texts>
    );
}
