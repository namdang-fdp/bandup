import { getTranslations } from 'next-intl/server';
import { BlogTags } from '@/features/blog/components/blog-tags';
import { PermissionGate } from '@/features/identity/components/permission-gate';

export async function generateMetadata() {
    return { title: (await getTranslations('blog'))('tagsAdmin.title') };
}

export default function Page() {
    return (
        <PermissionGate permission="blog:review">
            <BlogTags />
        </PermissionGate>
    );
}
