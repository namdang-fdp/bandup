import { getTranslations } from 'next-intl/server';
import { PostEditor } from '@/features/blog/components/post-editor';
import { PermissionGate } from '@/features/identity/components/permission-gate';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('blog'))('edit') };
}

export default async function Page({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    return (
        <Texts
            names={[
                'blog.returnedOn',
                'blog.removedOn',
                'blog.steps',
                'blog.status',
                'blog.step',
                'blog.mine.title',
                'blog.editor',
                'blog.submit',
                'blog.toast',
            ]}
        >
            <PermissionGate permission="blog:write">
                <PostEditor id={(await params).id} />
            </PermissionGate>
        </Texts>
    );
}
