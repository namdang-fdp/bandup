import { getTranslations } from 'next-intl/server';
import { Result } from './result';

export async function generateMetadata() {
    return { title: (await getTranslations('mockExam'))('title') };
}

export default async function Page({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    return <Result {...await params} />;
}
