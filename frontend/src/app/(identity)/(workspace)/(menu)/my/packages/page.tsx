import { getTranslations } from 'next-intl/server';
import { MyPackages } from '@/features/intake/components/my-packages';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('intake'))('mine.title') };
}

export default function Page() {
    return (
        <Texts
            names={[
                'content.problem',
                'content.list',
                'content.origin.mark',
                'intake.items',
                'intake.question',
                'intake.group',
                'intake.state',
                'intake.newVersion',
                'intake.openNewVersion',
                'intake.finding',
                'intake.mine',
                'intake.type',
            ]}
        >
            <MyPackages />
        </Texts>
    );
}
