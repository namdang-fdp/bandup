import { getTranslations } from 'next-intl/server';
import { PlanPage } from '@/features/billing/components/plan-page';

export async function generateMetadata() {
    return { title: (await getTranslations('billing'))('title') };
}

export default function Page() {
    return <PlanPage />;
}
