import { getTranslations } from 'next-intl/server';
import { FriendsPage } from '@/features/community/components/friends-page';

export async function generateMetadata() {
    return { title: (await getTranslations('community'))('title') };
}

export default function Page() {
    return <FriendsPage />;
}
