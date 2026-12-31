import { getTranslations } from 'next-intl/server';
import { MyPackage } from '@/features/intake/components/my-package';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('intake'))('mine.title') };
}

export default async function Page({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    return (
        <Texts
            names={[
                'content.problem',
                'content.origin.mark',
                'intake.processing',
                'intake.items',
                'intake.question',
                'intake.group',
                'intake.state',
                'intake.newVersion',
                'intake.openNewVersion',
                'intake.finding',
                'intake.mine.kept',
            ]}
        >
            <MyPackage id={(await params).id} />
        </Texts>
    );
}
