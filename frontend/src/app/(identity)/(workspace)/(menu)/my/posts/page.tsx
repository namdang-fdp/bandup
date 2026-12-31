import { getTranslations } from 'next-intl/server';
import { MyPosts } from '@/features/blog/components/my-posts';
import { PermissionGate } from '@/features/identity/components/permission-gate';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('blog'))('mine.title') };
}

export default function Page() {
    return (
        <Texts
            names={[
                'content.list',
                'blog.write',
                'blog.featured',
                'blog.someone',
                'blog.viewCount',
                'blog.reactionCount',
                'blog.commentCount',
                'blog.locked',
                'blog.onlyMe',
                'blog.stillPublic',
                'blog.returnedOn',
                'blog.removedOn',
                'blog.steps',
                'blog.retry',
                'blog.cancel',
                'blog.list.all',
                'blog.list.clear',
                'blog.status',
                'blog.step',
                'blog.rows',
                'blog.mine',
                'blog.saved.title',
                'blog.stats.title',
                'blog.editor.untitled',
                'blog.toast',
            ]}
        >
            <PermissionGate permission="blog:write">
                <MyPosts />
            </PermissionGate>
        </Texts>
    );
}
