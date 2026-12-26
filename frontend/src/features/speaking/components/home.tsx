'use client';

import { ArrowRight, UsersRound } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Image from 'next/image';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Workspace } from '@/components/workspace';
import { useExaminers } from '../hooks/use-examiners';
import { usePreferences } from '../utils/preferences';
import { folderOf } from '../utils/rooms';
import { History } from './history';
import { Portrait } from './portrait';
import { chosenExaminer } from './setup/choices';
import { UsesNote } from './uses-note';

/** The way into the room, and the sessions before this one. */
export function Home() {
    const t = useTranslations('speaking');
    const { room, examinerId } = usePreferences();
    const examiners = useExaminers();
    const examiner = chosenExaminer(examiners.data?.examiners, examinerId);
    return (
        <Workspace
            title={t('title')}
            actions={
                <Button variant="outline" asChild>
                    <Link href="/speaking/examiners">
                        <UsersRound aria-hidden />
                        {t('examiners.title')}
                    </Link>
                </Button>
            }
        >
            <section className="enter relative isolate grid min-h-72 overflow-hidden rounded-[2rem] shadow-lg md:min-h-88">
                <Image
                    src={`${folderOf(room)}/still.webp`}
                    alt=""
                    fill
                    priority
                    sizes="(min-width: 768px) 60rem, 100vw"
                    className="-z-10 object-cover"
                />
                <div className="absolute inset-0 -z-10 bg-linear-to-r from-[#351d2d]/85 via-[#351d2d]/55 to-transparent" />
                {examiner?.portraitUrl && (
                    <div className="absolute right-[4%] bottom-0 -z-10 h-[94%] w-[46%] max-w-80 max-md:right-[-12%] max-md:h-[70%] max-md:w-[62%]">
                        <Portrait examiner={examiner} className="bg-none" />
                    </div>
                )}
                <div className="grid max-w-[26rem] content-center justify-items-start gap-5 p-6 text-white md:p-10">
                    <h2 className="text-3xl text-balance text-white md:text-[2.75rem] md:leading-[1.1]">
                        {t('home.title')}
                    </h2>
                    <Button size="lg" asChild>
                        <Link href="/speaking/new">
                            {t('home.start')}
                            <ArrowRight aria-hidden />
                        </Link>
                    </Button>
                </div>
            </section>
            <UsesNote />
            <History />
        </Workspace>
    );
}
