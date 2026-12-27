'use client';

import { ArrowRight, UsersRound } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Image from 'next/image';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Workspace } from '@/components/workspace';
import { History } from './history';
import { UsesNote, useSpeakingUses } from './uses-note';

/** The way into the room, and the sessions before this one. */
export function Home() {
    const t = useTranslations('speaking');
    const { open } = useSpeakingUses();
    return (
        <Workspace
            title={t('title')}
            intro="SPEAKING"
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
                    src="/speaking/examiner.webp"
                    alt=""
                    fill
                    priority
                    sizes="(min-width: 768px) 60rem, 100vw"
                    className="-z-10 object-cover object-[78%_50%]"
                />
                <div className="absolute inset-0 -z-10 bg-linear-to-r from-[#351d2d]/85 via-[#351d2d]/55 to-transparent" />
                <div className="grid max-w-[26rem] content-center justify-items-start gap-5 p-6 text-white md:p-10">
                    <h2 className="text-3xl text-balance text-white md:text-[2.75rem] md:leading-[1.1]">
                        {t('home.title')}
                    </h2>
                    {open && (
                        <Button size="lg" asChild>
                            <Link href="/speaking/new">
                                {t('home.start')}
                                <ArrowRight aria-hidden />
                            </Link>
                        </Button>
                    )}
                </div>
            </section>
            <UsesNote />
            <History />
        </Workspace>
    );
}
