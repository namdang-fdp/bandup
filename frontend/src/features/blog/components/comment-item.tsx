import { Ellipsis, EyeOff, Flag, Pencil, Trash2, Undo2 } from 'lucide-react';
import { useFormatter, useNow, useTranslations } from 'next-intl';
import Link from 'next/link';
import { useRef, useState } from 'react';
import { useExamText } from '@/components/exam/exam-labels';
import { LearnerAvatar } from '@/components/learner-avatar';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useOpenAccount } from '@/lib/auth/use-account';
import {
    addComment,
    deleteComment,
    editComment,
    hideComment,
    type Comment,
    type Target,
} from '../api/comments';
import { useAnswers, useCommentAction } from '../hooks/use-comments';
import { useSignInFirst } from '../hooks/use-post-actions';
import { useToast } from '../hooks/use-toast';
import { CommentForm } from './comment-form';
import { ReportDialog } from './report-dialog';

/** A comment with its answers. */
export function CommentItem({
    comment,
    target,
    open,
}: {
    comment: Comment;
    target: Target;
    /** Whether the reader may write here now. */
    open: boolean;
}) {
    const t = useTranslations('blog.comments');
    const { part: partName } = useExamText();
    const account = useOpenAccount();
    const signIn = useSignInFirst();
    const [answering, answer] = useState(false);
    const [all, showAll] = useState(false);
    const more = useAnswers(comment.id, all);
    const answers =
        (all && more.data?.pages.flatMap((page) => page.data)) ||
        comment.answers;
    const hidden = comment.answerCount - answers.length;
    const add = useCommentAction((text: string) =>
        addComment(target, { text, parentId: comment.id }),
    );
    return (
        <li className="grid min-w-0 gap-4">
            <Words comment={comment} open={open}>
                {comment.partCode && (
                    <Badge variant="outline">
                        {partName(comment.partCode)}
                    </Badge>
                )}
                {comment.otherVersion && (
                    <Badge variant="outline">{t('otherVersion')}</Badge>
                )}
            </Words>
            <div className="grid min-w-0 gap-4 pl-6 md:pl-12">
                {answers.length > 0 && (
                    <ul className="grid gap-4 border-l-2 pl-4">
                        {answers.map((one) => (
                            <li key={one.id} className="min-w-0">
                                <Words comment={one} open={open} />
                            </li>
                        ))}
                    </ul>
                )}
                {hidden > 0 && (!all || more.hasNextPage) && (
                    <Button
                        variant="link"
                        size="sm"
                        className="justify-self-start px-0"
                        disabled={more.isFetching}
                        onClick={() =>
                            all ? void more.fetchNextPage() : showAll(true)
                        }
                    >
                        {t('moreAnswers', { count: hidden })}
                    </Button>
                )}
                {open &&
                    comment.state === 'VISIBLE' &&
                    (answering ? (
                        <CommentForm
                            autoFocus
                            label={t('answerTo', {
                                name: comment.author?.displayName ?? '',
                            })}
                            submit={t('answer')}
                            busy={add.isPending}
                            error={add.error}
                            onCancel={() => answer(false)}
                            onSubmit={(text) =>
                                add.mutateAsync(text).then(() => {
                                    answer(false);
                                    // The new one comes last, after those not shown yet.
                                    if (comment.answerCount >= 3) showAll(true);
                                })
                            }
                        />
                    ) : (
                        <Button
                            variant="link"
                            size="sm"
                            className="justify-self-start px-0"
                            onClick={() =>
                                account ? answer(true) : signIn('#comments')
                            }
                        >
                            {t('answer')}
                        </Button>
                    ))}
            </div>
        </li>
    );
}

/** One comment or answer, and what its reader can do with it. */
function Words({
    comment,
    open,
    children,
}: {
    comment: Comment;
    open: boolean;
    children?: React.ReactNode;
}) {
    const t = useTranslations('blog.comments');
    const format = useFormatter();
    const now = useNow({ updateInterval: 60_000 });
    const toast = useToast();
    const account = useOpenAccount();
    const signIn = useSignInFirst();
    const menu = useRef<HTMLButtonElement>(null);
    const [doing, act] = useState<'edit' | 'delete' | 'report' | null>(null);
    const edit = useCommentAction((text: string) =>
        editComment(comment.id, text),
    );
    const remove = useCommentAction(() => deleteComment(comment.id));
    const hide = useCommentAction((hidden: boolean) =>
        hideComment(comment.id, hidden),
    );
    const { author, state, own } = comment;
    if (!author)
        return (
            <p className="text-muted-foreground flex min-h-10 items-center italic">
                {t(state === 'HIDDEN' ? 'hidden' : 'deleted')}
            </p>
        );
    const mayHide = account?.session.permissions.includes('blog:review');
    const name = author.displayName;
    const face = (
        <LearnerAvatar
            // Visitors do not learn it, so for them the face follows the name.
            id={author.id ?? author.displayName}
            url={author.avatarUrl}
            // The next reading of the list brings a new link.
            read={async () => null}
            size={36}
            className="size-9"
        />
    );
    return (
        <div className="flex min-w-0 gap-3">
            <div className="shrink-0" aria-hidden>
                {face}
            </div>
            <div className="grid min-w-0 flex-1 gap-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    {author.handle ? (
                        <Link
                            href={`/u/${author.handle}`}
                            className="font-extrabold break-words underline-offset-4 hover:underline"
                        >
                            {name}
                        </Link>
                    ) : (
                        <span className="font-extrabold break-words">
                            {name}
                        </span>
                    )}
                    <span className="text-muted-foreground text-sm">
                        <time
                            dateTime={comment.createdAt}
                            title={format.dateTime(
                                new Date(comment.createdAt),
                                { dateStyle: 'medium', timeStyle: 'short' },
                            )}
                        >
                            {format.relativeTime(
                                new Date(comment.createdAt),
                                now,
                            )}
                        </time>
                        {comment.editedAt && ` · ${t('edited')}`}
                    </span>
                    {children}
                    {state === 'HIDDEN' && (
                        <Badge variant="destructive">{t('hiddenNow')}</Badge>
                    )}
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button
                                ref={menu}
                                variant="ghost"
                                size="icon"
                                className="-my-2 ml-auto size-9"
                                aria-label={t('actions', { name })}
                            >
                                <Ellipsis />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                            {own && open && state === 'VISIBLE' && (
                                <DropdownMenuItem onSelect={() => act('edit')}>
                                    <Pencil />
                                    {t('edit')}
                                </DropdownMenuItem>
                            )}
                            {own && (
                                <DropdownMenuItem
                                    variant="destructive"
                                    onSelect={() => act('delete')}
                                >
                                    <Trash2 />
                                    {t('delete')}
                                </DropdownMenuItem>
                            )}
                            {!own && state === 'VISIBLE' && (
                                <DropdownMenuItem
                                    onSelect={() =>
                                        account
                                            ? act('report')
                                            : signIn('#comments')
                                    }
                                >
                                    <Flag />
                                    {t('report')}
                                </DropdownMenuItem>
                            )}
                            {mayHide && !own && (
                                <DropdownMenuItem
                                    disabled={hide.isPending}
                                    onSelect={() =>
                                        hide.mutate(state === 'VISIBLE', {
                                            onError: toast.error,
                                        })
                                    }
                                >
                                    {state === 'VISIBLE' ? (
                                        <EyeOff />
                                    ) : (
                                        <Undo2 />
                                    )}
                                    {t(state === 'VISIBLE' ? 'hide' : 'show')}
                                </DropdownMenuItem>
                            )}
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
                {doing === 'edit' ? (
                    <CommentForm
                        autoFocus
                        label={t('edit')}
                        submit={t('saveEdit')}
                        start={comment.text ?? ''}
                        busy={edit.isPending}
                        error={edit.error}
                        onCancel={() => act(null)}
                        onSubmit={(text) =>
                            edit.mutateAsync(text).then(() => act(null))
                        }
                    />
                ) : (
                    <p className="break-words whitespace-pre-line">
                        {comment.text}
                    </p>
                )}
            </div>
            {doing === 'report' && (
                <ReportDialog
                    target={{ kind: 'comment', id: comment.id }}
                    onClose={() => act(null)}
                />
            )}
            {doing === 'delete' && (
                <AlertDialog open onOpenChange={() => act(null)}>
                    <AlertDialogContent
                        // Radix only knows the way back to a trigger, and there is none.
                        onCloseAutoFocus={() => menu.current?.focus()}
                    >
                        <AlertDialogHeader>
                            <AlertDialogTitle>
                                {t('deleteTitle')}
                            </AlertDialogTitle>
                            <AlertDialogDescription>
                                {t('deleteText')}
                            </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                            <AlertDialogCancel>{t('cancel')}</AlertDialogCancel>
                            <AlertDialogAction
                                onClick={() =>
                                    remove.mutate(undefined, {
                                        onError: toast.error,
                                    })
                                }
                            >
                                {t('delete')}
                            </AlertDialogAction>
                        </AlertDialogFooter>
                    </AlertDialogContent>
                </AlertDialog>
            )}
        </div>
    );
}
