import { getTranslations } from 'next-intl/server';
import { AttemptHistory } from '@/features/practice/components/attempt-history';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('identity'))('history') };
}

export default function Page() {
    return (
        <Texts
            names={[
                'content.cancel',
                'content.list',
                'practice.title',
                'practice.resume',
                'practice.today',
                'practice.onDay',
                'practice.abandon',
                'practice.list.skill',
                'practice.marks',
                'practice.estimate',
                'practice.notGraded',
                'practice.notGradedSkill',
                'practice.history',
                'practice.removed.title',
            ]}
        >
            <AttemptHistory />
        </Texts>
    );
}
