'use client';

import { ExternalLink } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { NoteDialog } from '@/components/note-dialog';
import { OpenPage } from '@/components/open-page';
import { useReading, type Reading as Within } from '@/components/reading';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { MorphButton } from '@/components/ui/morph-button';
import { Switch } from '@/components/ui/switch';
import { Workspace } from '@/components/workspace';
import { ApiError } from '@/lib/api/errors';
import { useAccount } from '@/lib/auth/use-account';
import {
    publishPost,
    removePost,
    returnPost,
    switchPost,
    type PostDraft,
} from '../api/posts';
import { usePost, usePostAction, useTags } from '../hooks/use-posts';
import { useToast } from '../hooks/use-toast';
import { PostBadge, PostSteps } from './post-labels';
import { RichText } from './rich-text';

const submissionOf = ({ steps }: PostDraft) =>
    steps.findLast(({ action }) => action === 'SUBMIT');

/** An article as its readers would see it, with what a reviewer can decide. */
export function ReviewPost({ id }: { id: string }) {
    const t = useTranslations('blog');
    const post = usePost('admin', id);
    const within = useReading(
        post.data?.status === 'IN_REVIEW'
            ? submissionOf(post.data)?.id
            : undefined,
    );
    const back = within?.back ?? {
        href: '/admin/blog',
        text: t('review.title'),
    };
    return (
        <OpenPage query={post} back={back}>
            {(data) => (
                <Reading
                    post={data}
                    reload={() => void post.refetch()}
                    back={back}
                    onward={within?.onward ?? back.href}
                    bar={within?.bar}
                />
            )}
        </OpenPage>
    );
}

function Reading({
    post,
    reload,
    back,
    onward,
    bar,
}: {
    post: PostDraft;
    reload: () => void;
    back: Within['back'];
    onward: string;
    bar: ReactNode;
}) {
    const t = useTranslations('blog');
    const router = useRouter();
    const toast = useToast();
    const { session } = useAccount();
    const tags = useTags().data ?? [];
    const [asking, ask] = useState<'return' | 'remove' | null>(null);
    const publish = usePostAction(publishPost);
    const sendBack = usePostAction(returnPost);
    const remove = usePostAction(removePost);
    const change = usePostAction(switchPost);
    const own = post.authorId === session.id;
    // Only administrators have this permission, and only they decide about their own.
    const mayDecide = !own || session.permissions.includes('user:manage');
    const waiting = post.status === 'IN_REVIEW';
    const submission = submissionOf(post);
    const cover = post.pictures.find(({ id }) => id === post.coverImageId);
    const refused = (error: unknown) => {
        toast.error(error);
        // Another reviewer or the author was faster.
        if (error instanceof ApiError && error.status === 409) reload();
    };
    return (
        <Workspace
            title={post.title}
            description={`${post.authorName || t('someone')} · ${tags
                .filter(({ id }) => post.tagIds.includes(id))
                .map(({ name }) => name)
                .join(', ')}`}
            back={back}
            actions={
                <>
                    {post.published && post.slug && (
                        <Button variant="outline" asChild>
                            <Link href={`/blog/${post.slug}`}>
                                <ExternalLink />
                                {t(waiting ? 'review.old' : 'mine.open')}
                            </Link>
                        </Button>
                    )}
                    <PostBadge status={post.status} />
                </>
            }
        >
            {bar}
            <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_19rem] lg:items-start">
                <Card className="gap-6 px-5 md:px-8">
                    {cover && (
                        // eslint-disable-next-line @next/next/no-img-element -- a signed link
                        <img
                            src={cover.url}
                            width={cover.width}
                            height={cover.height}
                            alt={t('editor.coverNow')}
                            className="aspect-[1.91] h-auto w-full rounded-3xl object-cover"
                        />
                    )}
                    <RichText content={post.content} pictures={post.pictures} />
                </Card>
                <div className="grid gap-6 lg:sticky lg:top-6">
                    <Card className="gap-4 px-6">
                        {!mayDecide && (
                            <p className="bg-warning-soft rounded-2xl px-4 py-3 font-semibold">
                                {t('review.own')}
                            </p>
                        )}
                        {waiting && (
                            <>
                                <p className="text-muted-foreground text-sm">
                                    {t('review.hint')}
                                </p>
                                <MorphButton
                                    disabled={!mayDecide || !submission}
                                    phase={publish.isPending ? 'busy' : 'idle'}
                                    busyLabel={t('review.publishing')}
                                    onClick={() =>
                                        publish.mutate(
                                            {
                                                id: post.id,
                                                submissionId: submission!.id,
                                            },
                                            {
                                                onSuccess: () => {
                                                    toast.success('published');
                                                    router.push(onward);
                                                },
                                                onError: refused,
                                            },
                                        )
                                    }
                                >
                                    {t('review.publish')}
                                </MorphButton>
                                <Button
                                    variant="outline"
                                    disabled={!mayDecide}
                                    onClick={() => ask('return')}
                                >
                                    {t('review.return')}
                                </Button>
                            </>
                        )}
                        {post.published && (
                            <>
                                {(
                                    [
                                        ['featured', post.featured],
                                        [
                                            'comments-locked',
                                            post.commentsLocked,
                                        ],
                                    ] as const
                                ).map(([name, on]) => (
                                    <div
                                        key={name}
                                        className="flex items-center justify-between gap-3"
                                    >
                                        <Label
                                            htmlFor={name}
                                            className="flex-1 py-1 text-base"
                                        >
                                            {t(
                                                name === 'featured'
                                                    ? 'review.feature'
                                                    : 'review.lock',
                                            )}
                                        </Label>
                                        <Switch
                                            id={name}
                                            checked={on}
                                            disabled={change.isPending}
                                            onCheckedChange={(next) =>
                                                change.mutate(
                                                    {
                                                        id: post.id,
                                                        name,
                                                        on: next,
                                                    },
                                                    { onError: refused },
                                                )
                                            }
                                        />
                                    </div>
                                ))}
                                <Button
                                    variant="outline"
                                    className="text-destructive"
                                    disabled={!mayDecide}
                                    onClick={() => ask('remove')}
                                >
                                    {t('review.remove')}
                                </Button>
                            </>
                        )}
                        {!waiting && !post.published && (
                            <Badge variant="outline">
                                {t('review.notPublic')}
                            </Badge>
                        )}
                    </Card>
                    <Card className="px-6">
                        <PostSteps steps={post.steps} />
                    </Card>
                </div>
            </div>
            {asking && (
                <NoteDialog
                    title={t(`review.${asking}Title`)}
                    text={t(`review.${asking}Text`)}
                    label={t('review.note')}
                    confirm={t(`review.${asking}`)}
                    sending={t('review.sending')}
                    destructive={asking === 'remove'}
                    busy={sendBack.isPending || remove.isPending}
                    error={sendBack.error ?? remove.error}
                    onClose={() => ask(null)}
                    onSend={(note) =>
                        (asking === 'return' ? sendBack : remove).mutate(
                            { id: post.id, note },
                            {
                                onSuccess: () => {
                                    toast.success(
                                        asking === 'return'
                                            ? 'returned'
                                            : 'removed',
                                    );
                                    router.push(onward);
                                },
                            },
                        )
                    }
                />
            )}
        </Workspace>
    );
}
