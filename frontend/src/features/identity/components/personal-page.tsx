'use client';

import { Settings } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Workspace } from '@/components/workspace';
import { useAccount } from '@/lib/auth/use-account';
import { AvatarButton } from './avatar-button';
import { GoalCard } from './goal-card';
import { UserAvatar } from './user-avatar';

/** The stop of the alley that belongs to the goal. */
const stops: Record<string, string> = { B1: '1', B2: '2', C1: '3' };

/** Who the learner is, what they aim at and how far they are. Only they can see it. */
export function PersonalPage({
    results,
    children,
}: {
    results: ReactNode;
    children: ReactNode;
}) {
    const t = useTranslations('identity');
    const locale = useLocale();
    const { profile } = useAccount();
    return (
        <Workspace title={t('profile')}>
            <Card className="enter gap-0 overflow-hidden py-0">
                <div className="relative h-36 md:h-52">
                    <Image
                        src={`/landing/hill-${stops[profile.targetLevel ?? ''] ?? '0'}-wide.webp`}
                        alt=""
                        fill
                        preload
                        sizes="(min-width: 64rem) 60rem, 100vw"
                        className="object-cover object-[50%_62%]"
                    />
                </div>
                <div className="flex flex-wrap items-end gap-x-5 gap-y-3 px-6 pb-6">
                    <div className="border-card bg-card relative -mt-14 shrink-0 rounded-full border-4">
                        <UserAvatar
                            size={112}
                            expression="happy"
                            animate
                            gaze="pointer"
                        />
                        <AvatarButton className="border-card absolute -right-1 -bottom-1 border-2" />
                    </div>
                    <div className="min-w-0 flex-1 basis-48 pt-3">
                        <h2 className="text-3xl break-words">
                            {profile.displayName}
                        </h2>
                        <p className="text-muted-foreground font-semibold">
                            {t('joined', {
                                month: new Date(
                                    profile.joinedAt,
                                ).toLocaleDateString(locale, {
                                    month: 'long',
                                    year: 'numeric',
                                }),
                            })}
                        </p>
                    </div>
                    <Button variant="outline" asChild>
                        <Link href="/account/settings">
                            <Settings />
                            {t('settings')}
                        </Link>
                    </Button>
                </div>
            </Card>
            <div className="grid items-start gap-6 lg:grid-cols-2">
                <GoalCard />
                <Card className="enter [--i:1]">
                    <CardHeader>
                        <CardTitle>
                            <h2 className="text-2xl">{t('results')}</h2>
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="grid gap-3">{results}</CardContent>
                </Card>
            </div>
            {children}
        </Workspace>
    );
}
