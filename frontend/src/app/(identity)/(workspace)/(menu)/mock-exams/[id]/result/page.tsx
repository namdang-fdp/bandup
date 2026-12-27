import { getTranslations } from 'next-intl/server';
import { Feelings } from '@/features/analytics/components/feelings';
import { MockExamResult } from '@/features/practice/components/mock-exam/result';

export async function generateMetadata() {
    return { title: (await getTranslations('mockExam'))('title') };
}

export default async function Page({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;
    return (
        <MockExamResult id={id}>
            <Feelings attemptId={id} />
        </MockExamResult>
    );
}
