import { getTranslations } from 'next-intl/server';
import { SavedPosts } from '@/features/blog/components/saved-posts';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('blog'))('saved.title') };
}

export default function Page() {
    return (
        <Texts
            names={[
                'content.list',
                'blog.title',
                'blog.featured',
                'blog.someone',
                'blog.minutes',
                'blog.reactionCount',
                'blog.commentCount',
                'blog.saved',
            ]}
        >
            <SavedPosts />
        </Texts>
    );
}
