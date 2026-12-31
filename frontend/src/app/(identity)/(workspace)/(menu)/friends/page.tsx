import { getTranslations } from 'next-intl/server';
import { FriendsPage } from '@/features/community/components/friends-page';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('community'))('title') };
}

export default function Page() {
    return (
        <Texts names={['community']}>
            <FriendsPage />
        </Texts>
    );
}
