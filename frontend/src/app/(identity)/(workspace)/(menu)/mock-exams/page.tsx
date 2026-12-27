import { getTranslations } from 'next-intl/server';
import { MockExams } from '@/features/practice/components/mock-exam/mock-exams';

export async function generateMetadata() {
    return { title: (await getTranslations('mockExam'))('title') };
}

export default function Page() {
    return <MockExams />;
}
