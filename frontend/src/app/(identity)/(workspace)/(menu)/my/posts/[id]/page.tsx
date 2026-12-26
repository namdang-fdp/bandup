import { getTranslations } from 'next-intl/server';
import { PostEditor } from '@/features/blog/components/post-editor';
import { PermissionGate } from '@/features/identity/components/permission-gate';

export async function generateMetadata() {
    return { title: (await getTranslations('blog'))('edit') };
}

export default async function Page({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    return (
        <PermissionGate permission="blog:write">
            <PostEditor id={(await params).id} />
        </PermissionGate>
    );
}
