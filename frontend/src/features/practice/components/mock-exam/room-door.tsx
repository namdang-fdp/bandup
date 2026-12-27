'use client';

import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { OpenPage } from '@/components/open-page';
import { useExam } from '../../hooks/use-mock-exam';

/** Finds the speaking session of an exam. The room itself belongs to another feature. */
export function RoomDoor({
    id,
    children,
}: {
    id: string;
    /** The room. It leads on by itself once its session is over. */
    children: (sessionId: string, next: string) => ReactNode;
}) {
    const t = useTranslations('mockExam');
    const exam = useExam(id);
    const next = `/mock-exams/${id}`;
    return (
        <OpenPage
            bare
            query={exam}
            back={{ href: '/mock-exams', text: t('title') }}
        >
            {({ speaking }) =>
                speaking?.sessionId ? (
                    children(speaking.sessionId, next)
                ) : (
                    <Back href={next} />
                )
            }
        </OpenPage>
    );
}

function Back({ href }: { href: string }) {
    const router = useRouter();
    useEffect(() => router.replace(href), [router, href]);
    return null;
}
