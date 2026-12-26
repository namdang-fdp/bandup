'use client';

import {
    Bookmark,
    ChartColumn,
    Ellipsis,
    ExternalLink,
    Plus,
    Trash2,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { FormError } from '@/components/form-error';
import {
    AlertDialog,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { MorphButton } from '@/components/ui/morph-button';
import { Workspace } from '@/components/workspace';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import { createPost, deletePost, type MyPost } from '../api/posts';
import { usePostAction } from '../hooks/use-posts';
import { useToast } from '../hooks/use-toast';
import { PostRows } from './post-rows';

/** Every article of the author, and the way to a new one. */
export function MyPosts() {
    const t = useTranslations('blog');
    const router = useRouter();
    const toast = useToast();
    const message = useErrorMessage();
    const [doomed, doom] = useState<MyPost | null>(null);
    const create = usePostAction(createPost);
    const remove = usePostAction(deletePost);
    const start = (
        <MorphButton
            phase={create.isPending || create.isSuccess ? 'busy' : 'idle'}
            busyLabel={t('mine.starting')}
            onClick={() =>
                create.mutate(undefined, {
                    onSuccess: ({ id }) => router.push(`/my/posts/${id}`),
                    onError: toast.error,
                })
            }
        >
            <Plus />
            {t('write')}
        </MorphButton>
    );
    return (
        <Workspace
            title={t('mine.title')}
            description={t('mine.description')}
            actions={
                <>
                    <Button variant="outline" asChild>
                        <Link href="/my/saved-posts">
                            <Bookmark />
                            {t('saved.title')}
                        </Link>
                    </Button>
                    {start}
                </>
            }
        >
            <PostRows
                scope="my"
                statuses={['DRAFT', 'IN_REVIEW', 'PUBLISHED', 'REMOVED']}
                renderActions={(post) => (
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button
                                variant="ghost"
                                size="icon"
                                aria-label={t('rows.actionsFor', {
                                    title: post.title || t('editor.untitled'),
                                })}
                            >
                                <Ellipsis />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                            {post.published && post.slug && (
                                <DropdownMenuItem asChild>
                                    <Link href={`/blog/${post.slug}`}>
                                        <ExternalLink />
                                        {t('mine.open')}
                                    </Link>
                                </DropdownMenuItem>
                            )}
                            {(post.published || post.viewCount > 0) && (
                                <DropdownMenuItem asChild>
                                    <Link href={`/my/posts/${post.id}/stats`}>
                                        <ChartColumn />
                                        {t('stats.title')}
                                    </Link>
                                </DropdownMenuItem>
                            )}
                            <DropdownMenuItem
                                variant="destructive"
                                onSelect={() => {
                                    remove.reset();
                                    doom(post);
                                }}
                            >
                                <Trash2 />
                                {t('mine.delete')}
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                )}
                empty={
                    <Card className="enter items-center gap-4 px-6 py-14 text-center">
                        <Image
                            src="/bu-writing.svg"
                            width={150}
                            height={150}
                            alt=""
                        />
                        <h2 className="text-2xl">{t('mine.emptyTitle')}</h2>
                        <p className="text-muted-foreground max-w-[52ch] text-pretty">
                            {t('mine.emptyText')}
                        </p>
                        {start}
                    </Card>
                }
            />
            <AlertDialog
                open={!!doomed}
                onOpenChange={(open) =>
                    !open && !remove.isPending && doom(null)
                }
            >
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>
                            {t('mine.deleteTitle')}
                        </AlertDialogTitle>
                        <AlertDialogDescription className="break-words">
                            {t('mine.deleteText', {
                                title: doomed?.title || t('editor.untitled'),
                            })}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <FormError>
                        {remove.error && message(remove.error)}
                    </FormError>
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={remove.isPending}>
                            {t('cancel')}
                        </AlertDialogCancel>
                        <MorphButton
                            variant="destructive"
                            phase={remove.isPending ? 'busy' : 'idle'}
                            busyLabel={t('mine.deleting')}
                            onClick={() =>
                                remove.mutate(doomed!.id, {
                                    onSuccess: () => {
                                        toast.success('deleted');
                                        doom(null);
                                    },
                                })
                            }
                        >
                            {t('mine.delete')}
                        </MorphButton>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </Workspace>
    );
}
