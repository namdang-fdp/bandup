import { getTranslations } from 'next-intl/server';
import { Lobby } from '@/features/practice/components/mock-exam/lobby';

export async function generateMetadata() {
    return { title: (await getTranslations('mockExam'))('title') };
}

export default async function Page({
    params,
}: {
    params: Promise<{ testId: string }>;
}) {
    return <Lobby {...await params} />;
}
