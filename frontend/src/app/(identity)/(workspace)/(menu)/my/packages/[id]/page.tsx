import { getTranslations } from 'next-intl/server';
import { MyPackage } from '@/features/intake/components/my-package';

export async function generateMetadata() {
    return { title: (await getTranslations('intake'))('mine.title') };
}

export default async function Page({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    return <MyPackage id={(await params).id} />;
}
