import { getTranslations } from 'next-intl/server';
import { Setup } from '@/features/speaking/components/setup';

export async function generateMetadata() {
    return { title: (await getTranslations('speaking'))('title') };
}

export default function Page() {
    return <Setup />;
}
