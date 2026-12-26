import { getTranslations } from 'next-intl/server';
import { PostStats } from '@/features/blog/components/post-stats';
import { PermissionGate } from '@/features/identity/components/permission-gate';

export async function generateMetadata() {
    return { title: (await getTranslations('blog'))('stats.title') };
}

export default async function Page({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    return (
        <PermissionGate permission="blog:write">
            <PostStats id={(await params).id} />
        </PermissionGate>
    );
}
