import { getTranslations } from 'next-intl/server';
import { Home } from '@/features/speaking/components/home';

export async function generateMetadata() {
    return { title: (await getTranslations('speaking'))('title') };
}

export default function Page() {
    return <Home />;
}
