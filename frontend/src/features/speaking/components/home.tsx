'use client';

import { UsersRound } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { known } from '@/components/list-filters';
import { Button } from '@/components/ui/button';
import { Workspace } from '@/components/workspace';
import { topics } from '@/lib/exam/exam-structure';
import { History } from './history';
import { TopicPicker } from './topic-picker';
import { UsesNote, useSpeakingUses } from './uses-note';

/** What to talk about, and the sessions before. */
export function Home() {
    const t = useTranslations('speaking');
    const subjectName = useTranslations('content.topic');
    const { open } = useSpeakingUses();
    const params = useSearchParams();
    const about = known(params.get('topic'), topics);
    const before = new URLSearchParams(params);
    before.delete('topic');
    before.delete('part');
    return (
        <Workspace
            title={about ? subjectName(about) : t('title')}
            intro="SPEAKING"
            wide
            back={about && { href: `/speaking?${before}`, text: t('title') }}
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
