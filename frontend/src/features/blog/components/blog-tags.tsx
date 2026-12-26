'use client';

import { Check, Pencil, Trash2, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import { FormError } from '@/components/form-error';
import { ListState } from '@/components/list-state';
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
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { MorphButton } from '@/components/ui/morph-button';
import { Workspace } from '@/components/workspace';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import { createTag, deleteTag, renameTag, type Tag } from '../api/posts';
import { usePostAction, useTags } from '../hooks/use-posts';
import { useToast } from '../hooks/use-toast';

/** The tags authors can choose from. */
export function BlogTags() {
    const t = useTranslations('blog');
    const message = useErrorMessage();
    const id = useId();
    const tags = useTags();
    const add = usePostAction(createTag);
    const [name, type] = useState('');
    return (
        <Workspace
            title={t('tagsAdmin.title')}
            description={t('tagsAdmin.text')}
            back={{ href: '/admin/blog', text: t('review.title') }}
        >
            <Card className="px-5 md:px-6">
                <form
                    className="grid gap-3"
                    onSubmit={(event) => {
                        event.preventDefault();
                        if (!name.trim() || add.isPending) return;
                        add.mutate(name.trim(), { onSuccess: () => type('') });
                    }}
                >
                    <Label htmlFor={id}>{t('tagsAdmin.new')}</Label>
                    <div className="flex flex-wrap gap-3">
                        <Input
                            id={id}
                            value={name}
                            maxLength={40}
                            className="min-w-0 flex-1 basis-52"
                            onChange={({ target }) => type(target.value)}
                        />
                        <MorphButton
                            type="submit"
                            disabled={!name.trim()}
                            phase={add.isPending ? 'busy' : 'idle'}
                            busyLabel={t('tagsAdmin.adding')}
                        >
                            {t('tagsAdmin.add')}
                        </MorphButton>
                    </div>
                    <FormError>{add.error && message(add.error)}</FormError>
                </form>
            </Card>
            <ListState query={tags}>
                {(data) => (
                    <Card className="block px-5 py-2 md:px-6">
                        <ul className="divide-y">
                            {data.map((tag) => (
                                <Row key={tag.id} tag={tag} />
                            ))}
                        </ul>
                    </Card>
                )}
            </ListState>
        </Workspace>
    );
}

function Row({ tag }: { tag: Tag }) {
    const t = useTranslations('blog');
    const toast = useToast();
    const rename = usePostAction(renameTag);
    const remove = usePostAction(deleteTag);
    const [name, type] = useState<string | null>(null);
    const [asking, ask] = useState(false);
    return (
        <li className="flex min-h-16 items-center gap-2 py-2">
            {name === null ? (
                <>
                    <p className="min-w-0 flex-1 font-extrabold break-words">
                        {tag.name}{' '}
                        <span className="text-muted-foreground text-sm font-semibold">
                            {t('tagsAdmin.posts', { count: tag.posts })}
                        </span>
                    </p>
                    <Button
                        variant="ghost"
                        size="icon"
                        aria-label={t('tagsAdmin.rename', { name: tag.name })}
                        onClick={() => type(tag.name)}
                    >
                        <Pencil />
                    </Button>
                    <Button
                        variant="ghost"
                        size="icon"
                        aria-label={t('tagsAdmin.delete', { name: tag.name })}
                        onClick={() => ask(true)}
                    >
                        <Trash2 />
                    </Button>
                </>
            ) : (
                <form
                    className="flex flex-1 items-center gap-2"
                    onSubmit={(event) => {
                        event.preventDefault();
                        if (!name.trim() || rename.isPending) return;
                        rename.mutate(
                            { id: tag.id, name: name.trim() },
                            {
                                onSuccess: () => type(null),
                                onError: toast.error,
                            },
                        );
                    }}
                >
                    <Input
                        autoFocus
                        value={name}
                        maxLength={40}
                        aria-label={t('tagsAdmin.rename', { name: tag.name })}
                        className="min-w-0 flex-1"
                        onChange={({ target }) => type(target.value)}
                        onKeyDown={({ key }) => key === 'Escape' && type(null)}
                    />
                    <Button
                        type="submit"
                        size="icon"
                        disabled={!name.trim()}
                        aria-label={t('comments.saveEdit')}
                    >
                        <Check />
                    </Button>
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={t('cancel')}
                        onClick={() => type(null)}
                    >
                        <X />
                    </Button>
                </form>
            )}
            <AlertDialog open={asking} onOpenChange={ask}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>
                            {t('tagsAdmin.deleteTitle', { name: tag.name })}
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            {t('tagsAdmin.deleteText', { count: tag.posts })}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>{t('cancel')}</AlertDialogCancel>
                        <AlertDialogAction
                            onClick={() =>
                                remove.mutate(tag.id, { onError: toast.error })
                            }
                        >
                            {t('comments.delete')}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </li>
    );
}
