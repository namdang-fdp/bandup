import { getTranslations } from 'next-intl/server';
import Link from 'next/link';
import { BackButton } from '@/components/back-button';
import { StatusScreen } from '@/components/status-screen';
import { Button } from '@/components/ui/button';

export async function generateMetadata() {
    return { title: (await getTranslations('status'))('notFoundTitle') };
}

export default async function NotFound() {
    const t = await getTranslations('status');
    return (
        <StatusScreen
            mood="wow"
            code="404"
            title={t('notFoundTitle')}
            text={t('notFoundText')}
        >
            <Button size="lg" asChild>
                <Link href="/">{t('home')}</Link>
            </Button>
            <BackButton home="/" />
        </StatusScreen>
    );
}
