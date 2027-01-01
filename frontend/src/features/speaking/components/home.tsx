'use client';

import { UsersRound } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Workspace } from '@/components/workspace';
import { History } from './history';
import { TopicPicker } from './topic-picker';
import { UsesNote, useSpeakingUses } from './uses-note';

/** What to talk about, and the sessions before. */
export function Home() {
    const t = useTranslations('speaking');
    const { open } = useSpeakingUses();
    return (
        <Workspace
            title={t('title')}
            intro="SPEAKING"
            wide
            actions={
                <Button variant="outline" asChild>
                    <Link href="/speaking/examiners">
                        <UsersRound aria-hidden />
                        {t('examiners.title')}
                    </Link>
                </Button>
            }
        >
            <UsesNote />
            {open && <TopicPicker />}
            <History />
        </Workspace>
    );
}
