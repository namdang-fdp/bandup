import { useMutation, useQuery } from '@tanstack/react-query';
import { CircleCheck, CircleDashed } from 'lucide-react';
import { useTranslations } from 'next-intl';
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
import { MorphButton } from '@/components/ui/morph-button';
import { useAccount } from '@/lib/auth/use-account';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import { getPost, submitPost, type PostDraft } from '../api/posts';

const checks = [
    'TITLE_LENGTH',
    'TEXT_SHORT',
    'TAG_MISSING',
    'NOT_FOR_EVERYONE',
] as const;

/** Says what is still missing, or whose name everyone will see, and only then submits. */
export function SubmitDialog({
    post,
    flush,
    onClose,
    onSubmitted,
}: {
    post: PostDraft;
    /** Saves what is left; false when it could not. */
    flush: () => Promise<boolean>;
    onClose: () => void;
    onSubmitted: () => void;
}) {
    const t = useTranslations('blog.submit');
    const message = useErrorMessage();
    const { profile } = useAccount();
    // Spring knows the rules, so it is asked about what it has after the last save.
    const now = useQuery({
        queryKey: ['post-check', post.id],
        queryFn: async () => {
            if (!(await flush())) throw new Error('not saved');
            return getPost('my', post.id);
        },
        gcTime: 0,
        staleTime: 0,
        retry: false,
    });
    const send = useMutation({
        mutationFn: () => submitPost(post.id),
        onSuccess: onSubmitted,
    });
    const problems = now.data?.problems;
    // Nothing changed since everyone reads it.
    const same = now.data?.status === 'PUBLISHED';
    const removed = now.data?.status === 'REMOVED';
    const ready = problems?.length === 0 && !same && !removed;
    return (
        <AlertDialog open onOpenChange={() => !send.isPending && onClose()}>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>
                        {t(!problems || ready ? 'title' : 'notReady')}
                    </AlertDialogTitle>
                    <AlertDialogDescription asChild>
                        <div className="grid gap-3">
                            {ready && (
                                <>
                                    <p>{t('text')}</p>
                                    <p className="bg-warning-soft text-foreground rounded-2xl px-4 py-3 font-semibold break-words">
                                        {t.rich('name', {
                                            name: profile.displayName,
                                            b: (words) => (
                                                <strong className="font-extrabold">
                                                    {words}
                                                </strong>
                                            ),
                                        })}
                                    </p>
                                </>
                            )}
                            {same && <p>{t('same')}</p>}
                            {removed && <p>{t('removed')}</p>}
                        </div>
                    </AlertDialogDescription>
                </AlertDialogHeader>
                {!!problems?.length && (
                    <ul className="grid gap-2">
                        {checks.map((check) => {
                            const open = problems.includes(check);
                            // Being meant for everyone is worth a line only when it is not.
                            if (check === 'NOT_FOR_EVERYONE' && !open)
                                return null;
                            const Icon = open ? CircleDashed : CircleCheck;
                            return (
                                <li key={check} className="flex gap-3">
                                    <Icon
                                        aria-label={t(open ? 'todo' : 'done')}
                                        className={
                                            open
                                                ? 'text-warning mt-0.5 size-5 shrink-0'
                                                : 'text-success mt-0.5 size-5 shrink-0'
                                        }
                                    />
                                    {t(`check.${check}`)}
                                </li>
                            );
                        })}
                    </ul>
                )}
                <FormError>
                    {now.error
                        ? t('notSaved')
                        : send.error && message(send.error)}
                </FormError>
                <AlertDialogFooter>
                    <AlertDialogCancel disabled={send.isPending}>
                        {t('back')}
                    </AlertDialogCancel>
                    <MorphButton
                        disabled={!ready}
                        phase={
                            send.isPending || now.isFetching ? 'busy' : 'idle'
                        }
                        busyLabel={t(send.isPending ? 'sending' : 'checking')}
                        onClick={() => send.mutate()}
                    >
                        {t('send')}
                    </MorphButton>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}
