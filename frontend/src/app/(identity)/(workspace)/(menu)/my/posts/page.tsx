import { getTranslations } from 'next-intl/server';
import { MyPosts } from '@/features/blog/components/my-posts';
import { PermissionGate } from '@/features/identity/components/permission-gate';

export async function generateMetadata() {
    return { title: (await getTranslations('blog'))('mine.title') };
}

export default function Page() {
    return (
        <PermissionGate permission="blog:write">
            <MyPosts />
        </PermissionGate>
    );
}
