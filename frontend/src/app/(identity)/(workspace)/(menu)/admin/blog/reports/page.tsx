import { getTranslations } from 'next-intl/server';
import { BlogReports } from '@/features/blog/components/blog-reports';
import { PermissionGate } from '@/features/identity/components/permission-gate';

export async function generateMetadata() {
    return { title: (await getTranslations('blog'))('reports.title') };
}

export default function Page() {
    return (
        <PermissionGate permission="blog:review">
            <BlogReports />
        </PermissionGate>
    );
}
