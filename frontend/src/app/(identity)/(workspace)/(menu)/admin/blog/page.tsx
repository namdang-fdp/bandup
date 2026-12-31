import { getTranslations } from 'next-intl/server';
import { ReviewPosts } from '@/features/blog/components/review-posts';
import { PermissionGate } from '@/features/identity/components/permission-gate';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('blog'))('review.title') };
}

export default function Page() {
    return (
        <Texts
            names={[
                'content.list',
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
                'blog.list.all',
                'blog.list.clear',
                'blog.status',
                'blog.step',
                'blog.rows',
                'blog.editor.untitled',
                'blog.review.title',
                'blog.review.empty',
                'blog.review.emptyText',
                'blog.review.read',
                'blog.review.view',
                'blog.reports.title',
                'blog.reports.count',
                'blog.tagsAdmin.title',
                'blog.toast',
            ]}
        >
            <PermissionGate permission="blog:review">
                <ReviewPosts />
            </PermissionGate>
        </Texts>
    );
}
