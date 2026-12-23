import { getTranslations } from 'next-intl/server';
import { MyTest } from '@/features/content/components/my-test';
import { PermissionGate } from '@/features/identity/components/permission-gate';

export async function generateMetadata() {
    return { title: (await getTranslations('content'))('mine.title') };
}

export default async function Page({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;
    return (
        <PermissionGate permission="content:write">
            <MyTest id={id} />
        </PermissionGate>
    );
}
