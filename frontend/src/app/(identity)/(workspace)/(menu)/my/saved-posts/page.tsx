import { getTranslations } from 'next-intl/server';
import { SavedPosts } from '@/features/blog/components/saved-posts';

export async function generateMetadata() {
    return { title: (await getTranslations('blog'))('saved.title') };
}

export default function Page() {
    return <SavedPosts />;
}
