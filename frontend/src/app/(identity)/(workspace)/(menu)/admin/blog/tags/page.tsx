import { getTranslations } from 'next-intl/server';
import { BlogTags } from '@/features/blog/components/blog-tags';
import { PermissionGate } from '@/features/identity/components/permission-gate';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('blog'))('tagsAdmin.title') };
}

export default function Page() {
    return (
        <Texts
            names={[
                'blog.cancel',
                'blog.review.title',
                'blog.tagsAdmin',
                'blog.comments.saveEdit',
                'blog.comments.delete',
                'blog.toast',
            ]}
        >
            <PermissionGate permission="blog:review">
                <BlogTags />
            </PermissionGate>
        </Texts>
    );
}
