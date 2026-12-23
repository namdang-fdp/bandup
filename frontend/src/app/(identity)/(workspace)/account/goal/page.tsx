import { getTranslations } from 'next-intl/server';
import { GoalForm } from '@/features/identity/components/goal-form';

export async function generateMetadata() {
    return { title: (await getTranslations('identity'))('studyGoal') };
}

export default function Page() {
    return <GoalForm />;
}
