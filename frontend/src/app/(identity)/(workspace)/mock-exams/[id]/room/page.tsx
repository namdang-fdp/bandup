import { getTranslations } from 'next-intl/server';
import { ExamRoom } from './room';

export async function generateMetadata() {
    return { title: (await getTranslations('mockExam'))('title') };
}

export default async function Page({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    return <ExamRoom {...await params} />;
}
