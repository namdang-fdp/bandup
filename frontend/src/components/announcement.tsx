'use client';

import { Megaphone, X } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { useAnnouncement } from '@/lib/control/use-pulse';
import { useWorkspacePreferences } from '@/lib/stores/workspace-preferences';

/** What an administrator tells everybody. Closed for good once somebody closes it. */
export function Announcement() {
    const t = useTranslations('announcement');
    const locale = useLocale();
    const notice = useAnnouncement();
    const { closedNotice, closeNotice } = useWorkspacePreferences();
    if (!notice || notice.id === closedNotice) return null;
    return (
        <div
            role="status"
            className="enter bg-brand mx-4 mt-4 flex items-center gap-3 rounded-3xl py-2 pr-2 pl-5 md:mx-8 print:hidden"
        >
            <Megaphone
                aria-hidden
                className="text-brand-text size-5 shrink-0"
            />
            <p className="min-w-0 flex-1 font-semibold break-words">
                {(locale === 'en' && notice.textEn) || notice.text}
            </p>
            <Button
                variant="ghost"
                size="icon"
                aria-label={t('close')}
                onClick={() => closeNotice(notice.id)}
            >
                <X className="size-5" />
            </Button>
        </div>
    );
}
