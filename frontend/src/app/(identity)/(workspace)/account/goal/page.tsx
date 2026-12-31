import { getTranslations } from 'next-intl/server';
import { GoalForm } from '@/features/identity/components/goal-form';
import { identityFormTexts } from '@/i18n/text-groups';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('identity'))('studyGoal') };
}

export default function Page() {
    return (
        <Texts
            names={[
                ...identityFormTexts,
                'identity.saving',
                'identity.goalQuestion',
                'identity.goalHint',
                'identity.exam',
                'identity.examHint',
                'identity.targetLevel',
                'identity.targetBand',
                'identity.examDate',
                'identity.chooseDate',
                'identity.clearDate',
                'identity.skip',
                'identity.finish',
            ]}
        >
            <GoalForm />
        </Texts>
    );
}
