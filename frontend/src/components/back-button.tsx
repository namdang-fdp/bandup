'use client';

import { useTranslations } from 'next-intl';
import { Button } from './ui/button';

/** Back to the page before this one. A link opened in a new tab has none, so it leads home. */
export function BackButton({ home }: { home: string }) {
    const t = useTranslations('status');
    return (
        <Button
            size="lg"
            variant="outline"
            onClick={() =>
                history.length > 1 ? history.back() : location.assign(home)
            }
        >
            {t('back')}
        </Button>
    );
}
