'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { BackButton } from './back-button';
import { StatusScreen } from './status-screen';
import { Button } from './ui/button';

/** Something failed that trying again may fix. */
export function ErrorScreen({
    text,
    retry,
    embedded,
    home = '/home',
}: {
    text?: string;
    /** Draws the page again, for one that crashed. */
    retry?: () => void;
    embedded?: boolean;
    /** Where home is. The landing page has its own. */
    home?: string;
}) {
    const t = useTranslations('status');
    const queries = useQueryClient();
    const tryAgain = async () => {
        // Whatever is loaded may be what failed, so load it again first.
        queries.removeQueries({ type: 'inactive' });
        await queries.invalidateQueries();
        retry?.();
    };
    return (
        <StatusScreen
            mood="sad"
            title={t('errorTitle')}
            text={text ?? t('errorText')}
            embedded={embedded}
        >
            <Button size="lg" onClick={tryAgain}>
                {t('retry')}
            </Button>
            <BackButton home={home} />
            <Button size="lg" variant="ghost" asChild>
                <Link href={home}>{t('home')}</Link>
            </Button>
        </StatusScreen>
    );
}
