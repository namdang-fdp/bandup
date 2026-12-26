'use client';

import { useQueryClient } from '@tanstack/react-query';
import {
    Check,
    CloudOff,
    Eye,
    LoaderCircle,
    Pencil,
    Undo2,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useId, useRef, useState } from 'react';
import { FormError } from '@/components/form-error';
import { OpenPage } from '@/components/open-page';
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
import { Label } from '@/components/ui/label';
import { MorphButton } from '@/components/ui/morph-button';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { Workspace } from '@/components/workspace';
import { useExamText } from '@/components/exam/exam-labels';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import {
    addPicture,
    discardPost,
    withdrawPost,
    type Picture,
    type PostDraft,
} from '../api/posts';
import {
    toRequest,
    usePostAutosave,
    type SaveState,
} from '../hooks/use-post-autosave';
import { postsKey, usePost, usePostAction } from '../hooks/use-posts';
import { useToast } from '../hooks/use-toast';
import { fromEditor, toEditor } from '../utils/doc';
import type { RichNode } from '../utils/outline';
import { toJpeg } from '../utils/picture';
import { openNote, PostSteps, ReviewerNote } from './post-labels';
import { PostSettings } from './post-settings';
import type { RichEditorHandle } from './rich-editor';
import { RichText } from './rich-text';
import { SubmitDialog } from './submit-dialog';

// Tiptap is large and needs a browser: only this page loads it, after everything else.
const RichEditor = dynamic(() => import('./rich-editor'), {
    ssr: false,
    loading: () => <Skeleton aria-busy className="h-96 rounded-3xl" />,
});

/** The author's page of one article, whatever state it is in. */
export function PostEditor({ id }: { id: string }) {
    const t = useTranslations('blog');
    const post = usePost('my', id);
    return (
        <OpenPage
            query={post}
            back={{ href: '/my/posts', text: t('mine.title') }}
        >
            {(data) =>
                data.status === 'IN_REVIEW' ? (
                    <Waiting post={data} />
                ) : (
                    <Writing key={data.id} post={data} />
                )
            }
        </OpenPage>
    );
}

/** Cannot be changed while a reviewer reads it. */
function Waiting({ post }: { post: PostDraft }) {
    const t = useTranslations('blog');
    const toast = useToast();
    const withdraw = usePostAction(withdrawPost);
    return (
        <Workspace
            title={post.title}
            back={{ href: '/my/posts', text: t('mine.title') }}
            actions={
                <MorphButton
                    variant="outline"
                    phase={withdraw.isPending ? 'busy' : 'idle'}
                    busyLabel={t('editor.withdrawing')}
                    onClick={() =>
                        withdraw.mutate(post.id, { onError: toast.error })
                    }
                >
                    <Undo2 />
                    {t('editor.withdraw')}
                </MorphButton>
            }
        >
            <p className="bg-info-soft rounded-2xl px-4 py-3 font-semibold">
                {t('editor.waiting')}
            </p>
            <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start">
                <Card className="px-5 md:px-8">
                    <RichText content={post.content} pictures={post.pictures} />
                </Card>
                <Card className="px-6">
                    <PostSteps steps={post.steps} />
                </Card>
            </div>
        </Workspace>
    );
}

function Writing({ post }: { post: PostDraft }) {
    const t = useTranslations('blog.editor');
    const list = useTranslations('blog.mine');
    const router = useRouter();
    const queries = useQueryClient();
    const toast = useToast();
    const id = useId();
    const editor = useRef<RichEditorHandle>(null);
    // The text lives in the editor; everything else here.
    const [draft, change] = useState(post);
    const latest = useRef(post);
    const [pictures, setPictures] = useState(post.pictures);
    const [preview, show] = useState<RichNode | null>(null);
    const [submitting, submit] = useState(false);
    const [hiding, hide] = useState(false);
    const discard = usePostAction(discardPost);

    const content = () =>
        editor.current
            ? fromEditor(editor.current.json())
            : latest.current.content;
    const save = usePostAutosave(
        post,
        () => toRequest({ ...latest.current, content: content() }),
        (found) => {
            latest.current = found;
            change(found);
            setPictures(found.pictures);
            editor.current?.set(toEditor(found.content));
        },
    );
    function edit(patch: Partial<PostDraft>) {
        latest.current = { ...latest.current, ...patch };
        change(latest.current);
        save.changed();
    }
    async function upload(file: File, kind: 'text' | 'cover') {
        try {
            const jpeg = await toJpeg(file, kind).catch(() => null);
            if (!jpeg) {
                toast.wrongPicture();
                return null;
            }
            const picture: Picture = await addPicture(post.id, jpeg);
            setPictures((before) => [...before, picture]);
            return picture;
        } catch (error) {
            toast.error(error);
            return null;
        }
    }
    const { saved } = save;
    const note = openNote(saved.steps.at(-1));
    const stopped = save.state === 'closed';
    return (
        <Workspace
            sticky
            title={t(post.title ? 'editTitle' : 'newTitle')}
            description={<Saved state={save.state} at={save.savedAt} />}
            back={{ href: '/my/posts', text: list('title') }}
            actions={
                <>
                    <Button
                        variant="ghost"
                        disabled={stopped}
                        onClick={() => {
                            if (preview) return show(null);
                            // The editor goes away meanwhile, so its text moves here.
                            const now = content();
                            latest.current = {
                                ...latest.current,
                                content: now,
                            };
                            change(latest.current);
                            show(now);
                        }}
                    >
                        {preview ? <Pencil /> : <Eye />}
                        {t(preview ? 'write' : 'preview')}
                    </Button>
                    <Button
                        disabled={stopped || save.state === 'conflict'}
                        onClick={() => submit(true)}
                    >
                        {t('submit')}
                    </Button>
                </>
            }
        >
            {note && <ReviewerNote step={note} />}
            {saved.published && saved.status === 'DRAFT' && (
                <div className="bg-info-soft flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3">
                    <p className="font-semibold">{t('stillPublic')}</p>
                    <MorphButton
                        variant="outline"
                        size="sm"
                        phase={discard.isPending ? 'busy' : 'idle'}
                        busyLabel={t('discarding')}
                        onClick={async () => {
                            await save.flush();
                            discard.mutate(post.id, {
                                onSuccess: () => {
                                    toast.success('discarded');
                                    router.push('/my/posts');
                                },
                                onError: toast.error,
                            });
                        }}
                    >
                        {t('discard')}
                    </MorphButton>
                </div>
            )}
            <SaveTrouble save={save} />
            {preview ? (
                <Card className="gap-6 px-5 md:px-8">
                    <h2 className="text-3xl leading-tight text-balance break-words md:text-4xl">
                        {draft.title || t('untitled')}
                    </h2>
                    <Cover draft={draft} pictures={pictures} />
                    <RichText content={preview} pictures={pictures} />
                </Card>
            ) : (
                <>
                    <Card className="gap-5 px-4 md:px-6">
                        <div className="grid gap-1">
                            <Label htmlFor={`${id}-title`} className="sr-only">
                                {t('title')}
                            </Label>
                            <Textarea
                                id={`${id}-title`}
                                value={draft.title}
                                rows={1}
                                maxLength={150}
                                placeholder={t('title')}
                                className="font-heading min-h-0 resize-none border-transparent px-2 py-1 text-2xl font-extrabold md:text-[1.75rem]"
                                // One line of text, however it wraps.
                                onKeyDown={(event) => {
                                    if (event.key === 'Enter')
                                        event.preventDefault();
                                }}
                                onChange={({ target }) =>
                                    edit({
                                        title: target.value.replace(
                                            /[\r\n\t]+/g,
                                            ' ',
                                        ),
                                    })
                                }
                            />
                        </div>
                        <RichEditor
                            handle={editor}
                            start={toEditor(draft.content)}
                            pictures={pictures}
                            label={t('text')}
                            onChange={save.changed}
                            onPicture={(file) => upload(file, 'text')}
                        />
                    </Card>
                    <PostSettings
                        draft={draft}
                        pictures={pictures}
                        onChange={(patch) => {
                            if (
                                patch.visibility === 'ONLY_ME' &&
                                saved.published
                            )
                                hide(true);
                            else edit(patch);
                        }}
                        onCover={async (file) => {
                            const picture = await upload(file, 'cover');
                            if (picture) edit({ coverImageId: picture.id });
                        }}
                    />
                </>
            )}
            {submitting && (
                <SubmitDialog
                    post={saved}
                    flush={save.flush}
                    onClose={() => submit(false)}
                    onSubmitted={() => {
                        void queries.invalidateQueries({
                            queryKey: [postsKey],
                        });
                        toast.success('submitted');
                        router.push('/my/posts');
                    }}
                />
            )}
            {hiding && (
                <AlertDialog open onOpenChange={() => hide(false)}>
                    <AlertDialogContent>
                        <AlertDialogHeader>
                            <AlertDialogTitle>
                                {t('hideTitle')}
                            </AlertDialogTitle>
                            <AlertDialogDescription>
                                {t('hideText')}
                            </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                            <AlertDialogCancel>{t('keep')}</AlertDialogCancel>
                            <AlertDialogAction
                                onClick={() => edit({ visibility: 'ONLY_ME' })}
                            >
                                {t('hide')}
                            </AlertDialogAction>
                        </AlertDialogFooter>
                    </AlertDialogContent>
                </AlertDialog>
            )}
        </Workspace>
    );
}

function Cover({ draft, pictures }: { draft: PostDraft; pictures: Picture[] }) {
    const cover = pictures.find(({ id }) => id === draft.coverImageId);
    if (!cover) return null;
    return (
        // eslint-disable-next-line @next/next/no-img-element -- a signed link
        <img
            src={cover.url}
            width={cover.width}
            height={cover.height}
            alt=""
            className="aspect-[1.91] h-auto w-full rounded-3xl object-cover"
        />
    );
}

function Saved({ state, at }: { state: SaveState; at: Date | null }) {
    const t = useTranslations('blog.editor');
    const text = useExamText();
    const [Icon, words] =
        state === 'saving' || state === 'dirty'
            ? [LoaderCircle, t('saving')]
            : state === 'saved'
              ? [Check, at ? t('savedAt', { time: text.time(at) }) : t('saved')]
              : [CloudOff, t('notSaved')];
    return (
        <span role="status" className="inline-flex items-center gap-1.5">
            <Icon aria-hidden className="size-4" />
            {words}
        </span>
    );
}

/** What stands between the author and a saved article. */
function SaveTrouble({ save }: { save: ReturnType<typeof usePostAutosave> }) {
    const t = useTranslations('blog.editor');
    const message = useErrorMessage();
    if (save.state === 'conflict')
        return (
            <div
                role="alert"
                className="bg-warning-soft grid gap-3 rounded-2xl px-4 py-4"
            >
                <h2 className="text-lg">{t('conflictTitle')}</h2>
                <p>{t('conflictText')}</p>
                <div className="flex flex-wrap gap-3">
                    <Button
                        variant="outline"
                        onClick={() => void save.takeLatest()}
                    >
                        {t('takeLatest')}
                    </Button>
                    <Button
                        variant="outline"
                        onClick={() => void save.keepMine()}
                    >
                        {t('keepMine')}
                    </Button>
                </div>
            </div>
        );
    if (save.state === 'closed')
        return (
            <FormError>
                {t('closed')}{' '}
                <Link href="/my/posts" className="underline">
                    {t('toList')}
                </Link>
            </FormError>
        );
    if (save.state === 'failed')
        return (
            <div className="grid justify-items-start gap-3">
                <FormError>
                    {t('failed', { reason: message(save.error) })}
                </FormError>
                <Button variant="outline" onClick={() => void save.flush()}>
                    {t('retry')}
                </Button>
            </div>
        );
    return null;
}
