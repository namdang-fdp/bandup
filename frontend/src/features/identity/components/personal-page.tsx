'use client';

import { Eye, Settings } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Workspace } from '@/components/workspace';
import { useAccount } from '@/lib/auth/use-account';
import { useReadProfile } from '../hooks/use-identity';
import { GoalCard } from './goal-card';
import { PictureButton } from './picture-button';
import { ProfileHeader } from './profile-header';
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
    const read = useReadProfile();
    const { profile } = useAccount();
    return (
        <Workspace title={t('profile')}>
            <ProfileHeader
                name={profile.displayName}
                joined={new Date(profile.joinedAt)}
                bio={profile.bio}
                cover={{
                    url: profile.coverUrl,
                    read: () => read().then((next) => next.coverUrl),
                }}
                drawing={`/landing/hill-${stops[profile.targetLevel ?? ''] ?? '0'}-wide.webp`}
                onCover={
                    <PictureButton
                        kind="cover"
                        className="absolute top-3 right-3"
                    />
                }
                avatar={
                    <>
                        <UserAvatar
                            size={112}
                            expression="happy"
                            animate
                            gaze="pointer"
                        />
                        <PictureButton
                            kind="avatar"
                            className="border-card absolute -right-1 -bottom-1 border-2"
                        />
                    </>
                }
                actions={
                    <>
                        {profile.visible && (
                            <Button variant="outline" asChild>
                                <Link href={`/u/${profile.handle}`}>
                                    <Eye />
                                    {t('publicPage.open')}
                                </Link>
                            </Button>
                        )}
                        <Button variant="outline" asChild>
                            <Link href="/account/settings">
                                <Settings />
                                {t('settings')}
                            </Link>
                        </Button>
                    </>
                }
            />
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
