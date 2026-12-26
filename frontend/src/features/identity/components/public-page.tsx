'use client';

import { EyeOff, Flag } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { BackButton } from '@/components/back-button';
import { ErrorScreen } from '@/components/error-screen';
import { FormError } from '@/components/form-error';
import { LearnerAvatar } from '@/components/learner-avatar';
import { StatusScreen } from '@/components/status-screen';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { MorphButton } from '@/components/ui/morph-button';
import { Skeleton } from '@/components/ui/skeleton';
import { Workspace } from '@/components/workspace';
import { site } from '@/config/site';
import { ApiError } from '@/lib/api/errors';
import { useAccount } from '@/lib/auth/use-account';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import { useClearPublicPage } from '../hooks/use-admin';
import { usePublicPage } from '../hooks/use-identity';
import { useToast } from '../hooks/use-toast';
import { ProfileHeader } from './profile-header';

/** What a learner chose to show others. Never their scores, tests, goal or exam date. */
export function PublicPage({
    handle,
    friend,
    children,
}: {
    handle: string;
    /** What the reader can do about knowing this learner. */
    friend?: (learner: { id: string }) => ReactNode;
    /** What else there is of this learner. */
    children?: (learner: { id: string }) => ReactNode;
}) {
    const t = useTranslations('identity.publicPage');
    const status = useTranslations('status');
    const message = useErrorMessage();
    const { session } = useAccount();
    const { data: page, error, refetch } = usePublicPage(handle);

    // Before the data: a page that was just hidden is still in memory.
    if (error instanceof ApiError && error.status === 404)
        return (
            <StatusScreen
                mood="wow"
                code="404"
                title={status('notFoundTitle')}
                text={status('notFoundText')}
                embedded
            >
                <Button size="lg" asChild>
                    <Link href="/home">{status('home')}</Link>
                </Button>
                <BackButton home="/home" />
            </StatusScreen>
        );
    if (error && !page) return <ErrorScreen text={message(error)} embedded />;
    if (!page)
        return (
            <Workspace title={t('title')}>
                <Skeleton className="h-72 rounded-3xl md:h-88" />
            </Workspace>
        );

    const own = page.id === session.id;
    const [year, month] = page.joinedMonth.split('-').map(Number);
    const again = (link: 'avatarUrl' | 'coverUrl') => () =>
        refetch().then(({ data }) => data?.[link] ?? null);
    return (
        <Workspace title={t('title')}>
            <ProfileHeader
                name={page.displayName}
                joined={new Date(year, month - 1)}
                bio={page.bio}
                cover={{ url: page.coverUrl, read: again('coverUrl') }}
                // The same for everyone: the own page draws one that gives the goal away.
                drawing="/landing/hill-0-wide.webp"
                avatar={
                    <LearnerAvatar
                        id={page.id}
                        url={page.avatarUrl}
                        read={again('avatarUrl')}
                        size={112}
                        expression="happy"
                    />
                }
                actions={
                    own ? (
                        <Button variant="outline" asChild>
                            <Link href="/account/settings">{t('edit')}</Link>
                        </Button>
                    ) : (
                        <>
                            {friend?.(page)}
                            <Button variant="outline" asChild>
                                <a
                                    href={`mailto:${site.email}?subject=${encodeURIComponent(t('reportSubject', { handle: page.handle }))}`}
                                >
                                    <Flag />
                                    {t('report')}
                                </a>
                            </Button>
                            {session.permissions.includes('user:manage') && (
                                <TakeDown
                                    id={page.id}
                                    name={page.displayName}
                                />
                            )}
                        </>
                    )
                }
            />
            {children?.(page)}
        </Workspace>
    );
}

/** For administrators. */
function TakeDown({ id, name }: { id: string; name: string }) {
    const t = useTranslations('identity');
    const toast = useToast();
    const message = useErrorMessage();
    const [open, setOpen] = useState(false);
    const clear = useClearPublicPage();
    return (
        <>
            <Button variant="outline" onClick={() => setOpen(true)}>
                <EyeOff />
                {t('publicPage.takeDown')}
            </Button>
            <Dialog
                open={open}
                onOpenChange={(next) => !clear.isPending && setOpen(next)}
            >
                <DialogContent closeLabel={t('close')}>
                    <DialogHeader>
                        <DialogTitle>
                            {t('publicPage.takeDown')} · {name}
                        </DialogTitle>
                        <DialogDescription>
                            {t('publicPage.takeDownText')}
                        </DialogDescription>
                    </DialogHeader>
                    <FormError>{clear.error && message(clear.error)}</FormError>
                    <MorphButton
                        variant="destructive"
                        phase={clear.isPending ? 'busy' : 'idle'}
                        busyLabel={t('working')}
                        onClick={() =>
                            clear.mutate(id, {
                                onSuccess: () => toast.success('takenDown'),
                            })
                        }
                    >
                        {t('publicPage.takeDown')}
                    </MorphButton>
                </DialogContent>
            </Dialog>
        </>
    );
}
