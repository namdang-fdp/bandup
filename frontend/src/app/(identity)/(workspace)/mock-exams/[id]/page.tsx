import { getTranslations } from 'next-intl/server';
// Read on the server, or the whole file would travel to the browser.
import { version } from '../../../../../../package.json';
import { Exam } from './exam';

export async function generateMetadata() {
    return { title: (await getTranslations('mockExam'))('title') };
}

export default async function Page({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    return <Exam id={(await params).id} appVersion={version} />;
}
