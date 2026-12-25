'use client';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { StatusScreen } from '@/components/status-screen';
import { Button } from '@/components/ui/button';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import { useTurnRemindersOff } from '../hooks/use-habit';

/**
 * Opened from a mail, often on a phone that is not signed in. The page asks Spring itself: a mail
 * scanner that only loads the link turns nothing off.
 */
export function RemindersOff() {
    const t = useTranslations('engagement.off');
    const message = useErrorMessage();
    const { mutate, error, isSuccess } = useTurnRemindersOff();
    const token = useRef('');
    const [broken, setBroken] = useState(false);
    useEffect(() => {
        // React runs this twice in development, and the address has the token only once.
        if (token.current) return;
        token.current = location.hash.slice(1);
        history.replaceState(history.state, '', location.pathname);
        if (token.current) mutate(token.current);
        else setBroken(true);
    }, [mutate]);

    const [title, text] = broken
        ? [t('broken'), t('brokenText')]
        : error
          ? [t('failed'), message(error)]
          : isSuccess
            ? [t('done'), t('doneText')]
            : [t('busy'), ''];
    return (
        <div aria-live="polite">
            <StatusScreen
                mood={broken || error ? 'sad' : 'wow'}
                title={title}
                text={text}
            >
                {error && (
                    <Button size="lg" onClick={() => mutate(token.current)}>
                        {t('retry')}
                    </Button>
                )}
                {(broken || error || isSuccess) && (
                    <Button
                        size="lg"
                        variant={error ? 'outline' : 'default'}
                        asChild
                    >
                        <Link href="/account/habit">{t('open')}</Link>
                    </Button>
                )}
            </StatusScreen>
        </div>
    );
}
