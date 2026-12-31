import { getTranslations } from 'next-intl/server';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Workspace } from '@/components/workspace';
import { OldScores } from '@/features/analytics/components/old-scores';
import {
    PlacementPapers,
    QuickTest,
} from '@/features/practice/components/placement';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('placement'))('title') };
}

export default async function Page() {
    const t = await getTranslations('placement');
    return (
        <Texts
            names={['placement.test', 'placement.scores', 'placement.papers']}
        >
            <Workspace
                title={t('title')}
                description={t('text')}
                actions={
                    <Button asChild variant="ghost">
                        <Link href="/practice">{t('skip')}</Link>
                    </Button>
                }
            >
                <QuickTest />
                <OldScores />
                <PlacementPapers />
            </Workspace>
        </Texts>
    );
}
