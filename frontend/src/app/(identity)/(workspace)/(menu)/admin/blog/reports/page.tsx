import { getTranslations } from 'next-intl/server';
import { BlogReports } from '@/features/blog/components/blog-reports';
import { PermissionGate } from '@/features/identity/components/permission-gate';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('blog'))('reports.title') };
}

export default function Page() {
    return (
        <Texts
            names={[
                'content.list',
                'blog.someone',
                'blog.review.title',
                'blog.reports',
                'blog.report.reason',
                'blog.comments.hide',
                'blog.toast',
            ]}
        >
            <PermissionGate permission="blog:review">
                <BlogReports />
            </PermissionGate>
        </Texts>
    );
}
