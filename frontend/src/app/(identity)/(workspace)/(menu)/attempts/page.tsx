import { getTranslations } from 'next-intl/server';
import { AttemptHistory } from '@/features/practice/components/attempt-history';

export async function generateMetadata() {
    return { title: (await getTranslations('identity'))('history') };
}

export default function Page() {
    return <AttemptHistory />;
}
