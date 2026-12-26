import { getTranslations } from 'next-intl/server';
import { Comments } from '@/features/blog/components/comments';
import { PracticeTest } from '@/features/practice/components/practice-test';

export async function generateMetadata() {
    return { title: (await getTranslations('practice'))('title') };
}

export default async function Page({
    params,
}: {
    params: Promise<{ testId: string }>;
}) {
    const id = (await params).testId;
    return (
        <PracticeTest id={id}>
            <Comments target={{ kind: 'test', id }} />
        </PracticeTest>
    );
}
