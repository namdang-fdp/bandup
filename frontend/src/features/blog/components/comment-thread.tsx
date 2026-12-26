import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { useExamText } from '@/components/exam/exam-labels';
import { FormError } from '@/components/form-error';
import { Button } from '@/components/ui/button';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { ApiError } from '@/lib/api/errors';
import { useOpenAccount } from '@/lib/auth/use-account';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import { addComment, type Order, type Target } from '../api/comments';
import { useCommentAction, useThread } from '../hooks/use-comments';
import { useSignInFirst } from '../hooks/use-post-actions';
import { useToast } from '../hooks/use-toast';
import { CommentForm } from './comment-form';
import { CommentItem } from './comment-item';
import { CommentsTitle } from './comments-title';

/**
 * What was written below an article or a test, and a field to join in. Everyone reads what is below
 * an article. Below a test Spring sends only what is about parts the reader submitted.
 */
export function CommentThread({
    target,
    count,
}: {
    target: Target;
    count?: number;
}) {
    const t = useTranslations('blog.comments');
    const account = useOpenAccount();
    const message = useErrorMessage();
    const [order, sort] = useState<Order>('NEWEST');
    const thread = useThread(target, order);
    const pages = thread.data?.pages;
    const comments = pages?.flatMap((page) => page.comments) ?? [];
    const last = pages?.at(-1);
    const needsAttempt =
        thread.error instanceof ApiError &&
        thread.error.code === 'COMMENTS_NEED_ATTEMPT';
    const shown = !!last || needsAttempt;
    useEffect(() => {
        // The browser looked for them when the page opened, and they were not there yet.
        if (shown && location.hash === '#comments')
            document.getElementById('comments')?.scrollIntoView();
    }, [shown]);
    // Without the parts there is nothing to talk about yet, and that is no error.
    if (needsAttempt)
        return (
            <section aria-labelledby="comments" className="grid gap-3">
                <CommentsTitle />
                <p className="text-muted-foreground">{t('needAttempt')}</p>
            </section>
        );
    return (
        <section
            aria-labelledby="comments"
            className="grid grid-cols-[minmax(0,1fr)] gap-5"
        >
            <div className="flex flex-wrap items-center justify-between gap-3">
                {/* The number is from when the page was made. Only visitors cannot change it. */}
                <CommentsTitle count={account ? undefined : count} />
                {comments.length > 1 && (
                    <Select
                        value={order}
                        onValueChange={(next) => sort(next as Order)}
                    >
                        <SelectTrigger aria-label={t('order')} size="sm">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent align="end">
                            <SelectItem value="NEWEST">
                                {t('newest')}
                            </SelectItem>
                            <SelectItem value="OLDEST">
                                {t('oldest')}
                            </SelectItem>
                        </SelectContent>
                    </Select>
                )}
            </div>
            {thread.error ? (
                <div className="grid justify-items-start gap-3">
                    <FormError>{message(thread.error)}</FormError>
                    <Button
                        variant="outline"
                        onClick={() => void thread.refetch()}
                    >
                        {t('retry')}
                    </Button>
                </div>
            ) : !last ? (
                <div aria-busy className="grid gap-4">
                    <Skeleton className="h-24 rounded-2xl" />
                    <Skeleton className="h-16 rounded-2xl" />
                </div>
            ) : (
                <>
                    {target.kind === 'test' && (
                        <p className="text-muted-foreground text-sm">
                            {t('onlyParts')}
                        </p>
                    )}
                    {last.open ? (
                        account ? (
                            <NewComment
                                target={target}
                                parts={last.partCodes}
                            />
                        ) : (
                            <Invitation />
                        )
                    ) : (
                        <p className="text-muted-foreground">{t('closed')}</p>
                    )}
                    {comments.length ? (
                        <ul className="grid gap-6">
                            {comments.map((comment) => (
                                <CommentItem
                                    key={comment.id}
                                    comment={comment}
                                    target={target}
                                    open={last.open}
                                />
                            ))}
                        </ul>
                    ) : (
                        last.open && (
                            <p className="text-muted-foreground">
                                {t('empty')}
                            </p>
                        )
                    )}
                    {thread.hasNextPage && (
                        <Button
                            variant="outline"
                            className="justify-self-start"
                            disabled={thread.isFetchingNextPage}
                            onClick={() => void thread.fetchNextPage()}
                        >
                            {t('more')}
                        </Button>
                    )}
                </>
            )}
        </section>
    );
}

/** Where the field is for others. */
function Invitation() {
    const t = useTranslations('blog.comments');
    const signIn = useSignInFirst();
    return (
        <div className="bg-card flex flex-wrap items-center justify-between gap-3 rounded-3xl border-2 py-3 pr-3 pl-5">
            <p className="text-muted-foreground font-semibold">{t('signIn')}</p>
            <Button size="sm" onClick={() => signIn('#comments')}>
                {t('signInButton')}
            </Button>
        </div>
    );
}

function NewComment({ target, parts }: { target: Target; parts: string[] }) {
    const t = useTranslations('blog.comments');
    const { part: partName } = useExamText();
    const toast = useToast();
    const [part, choose] = useState(parts[0]);
    const add = useCommentAction((text: string) =>
        addComment(target, {
            text,
            ...(target.kind === 'test' && { partCode: part }),
        }),
    );
    return (
        <CommentForm
            label={t('write')}
            submit={t('send')}
            busy={add.isPending}
            error={add.error}
            onSubmit={(text) =>
                add.mutateAsync(text).then(() => toast.success('commented'))
            }
        >
            {target.kind === 'post' && (
                <p className="text-muted-foreground text-sm">{t('public')}</p>
            )}
            {target.kind === 'test' && (
                <Select value={part} onValueChange={choose}>
                    <SelectTrigger aria-label={t('part')} size="sm">
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        {parts.map((code) => (
                            <SelectItem key={code} value={code}>
                                {partName(code)}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            )}
        </CommentForm>
    );
}
