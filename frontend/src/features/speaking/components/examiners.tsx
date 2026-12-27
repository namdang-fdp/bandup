'use client';

import {
    Camera,
    Ellipsis,
    FileUp,
    Globe,
    Pencil,
    Plus,
    Trash2,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { useId, useRef, useState } from 'react';
import { FormError } from '@/components/form-error';
import { HelpTip } from '@/components/help-tip';
import { ListState } from '@/components/list-state';
import { Segments } from '@/components/segments';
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
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { MorphButton } from '@/components/ui/morph-button';
import { Progress } from '@/components/ui/progress';
import { Workspace } from '@/components/workspace';
import { useAccount } from '@/lib/auth/use-account';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import type { ExaminerInfo, Voice } from '../api/speaking';
import {
    useCreateExaminer,
    useDeleteExaminer,
    useExaminers,
    useSaveExaminer,
    useShareExaminer,
} from '../hooks/use-examiners';
import {
    useVoiceSample,
    useVoices,
    type VoiceSample,
} from '../hooks/use-voices';
import { useVoiceText } from '../utils/voices';
import { Avaturn } from './avaturn';
import { PlayButton } from './play-button';
import { Portrait } from './portrait';
import { VoiceList } from './voice-list';

/** A start. Every other voice can be chosen as soon as the face is there. */
const FIRST_VOICES = {
    FEMALE: 'en-US-JennyNeural',
    MALE: 'en-US-GuyNeural',
};
/** What the backend takes. */
const MAX_BYTES = 50 * 1024 * 1024;
const reasons = [
    'NOT_AVATURN',
    'NO_FACE_ANIMATION',
    'TOO_COMPLEX',
    'INVALID_FILE',
    'UNSUPPORTED_FILE',
] as const;

/** The faces of the speaking room: shared ones, and those that the learner made. */
export function Examiners() {
    const t = useTranslations('speaking.examiners');
    const all = useTranslations('speaking');
    const examiners = useExaminers();
    const sample = useVoiceSample();
    const [making, setMaking] = useState(useSearchParams().get('new') === '1');
    const left = examiners.data?.left ?? 0;
    return (
        <Workspace
            title={t('title')}
            back={{ href: '/speaking', text: all('title') }}
            actions={
                left > 0 && (
                    <Button onClick={() => setMaking(true)}>
                        <Plus aria-hidden />
                        {t('new')}
                    </Button>
                )
            }
        >
            <ListState query={examiners}>
                {({ examiners: found }) => (
                    <>
                        {found.length ? (
                            <ul className="grid grid-cols-2 gap-4 md:grid-cols-3 md:gap-5 lg:grid-cols-4">
                                {found.map((examiner) => (
                                    <Item
                                        key={examiner.id}
                                        examiner={examiner}
                                        sample={sample}
                                    />
                                ))}
                            </ul>
                        ) : (
                            <div className="grid justify-items-center gap-4 py-14 text-center">
                                <span className="relative block aspect-[3/4] w-40 overflow-hidden rounded-3xl">
                                    <Portrait examiner={null} />
                                </span>
                                <p className="text-xl font-extrabold">
                                    {t(left > 0 ? 'none' : 'closed')}
                                </p>
                            </div>
                        )}
                        {left > 0 && <Maker open={making} onOpen={setMaking} />}
                    </>
                )}
            </ListState>
        </Workspace>
    );
}

function Item({
    examiner,
    sample,
}: {
    examiner: ExaminerInfo;
    sample: VoiceSample;
}) {
    const t = useTranslations('speaking.examiners');
    const message = useErrorMessage();
    const voice = useVoiceText();
    const voices = useVoices().data;
    const all = useTranslations('speaking');
    const { session } = useAccount();
    const share = useShareExaminer();
    const [open, setOpen] = useState<'edit' | 'delete' | null>(null);
    const { id, name, mine, shared, status, error } = examiner;
    const reason = reasons.find((code) => code === error);
    const ready = status === 'READY';
    const unheard = sample.id === id && sample.state === 'failed';
    return (
        <li className="bg-card relative grid content-start overflow-hidden rounded-3xl border shadow-sm">
            <span className="relative block aspect-[4/5]">
                <Portrait examiner={examiner} />
                {shared && (
                    <span className="bg-card/90 text-brand-text absolute top-3 left-3 flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold backdrop-blur-sm">
                        <Globe aria-hidden className="size-3.5" />
                        {t('shared')}
                    </span>
                )}
                {mine && (
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button
                                variant="secondary"
                                size="icon"
                                aria-label={t('more', { name })}
                                className="bg-card/90 absolute top-2.5 right-2.5 size-10"
                            >
                                <Ellipsis className="size-5" />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                            {ready && (
                                <DropdownMenuItem
                                    onSelect={() => setOpen('edit')}
                                >
                                    <Pencil aria-hidden />
                                    {t('edit')}
                                </DropdownMenuItem>
                            )}
                            {ready &&
                                session.permissions.includes(
                                    'content:publish',
                                ) && (
                                    <DropdownMenuItem
                                        disabled={share.isPending}
                                        onSelect={() =>
                                            share.mutate({
                                                id,
                                                shared: !shared,
                                            })
                                        }
                                    >
                                        <Globe aria-hidden />
                                        {t(shared ? 'unshare' : 'share')}
                                    </DropdownMenuItem>
                                )}
                            <DropdownMenuItem
                                variant="destructive"
                                onSelect={() => setOpen('delete')}
                            >
                                <Trash2 aria-hidden />
                                {t('delete')}
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                )}
            </span>
            <div className="flex items-center gap-3 p-3.5">
                {ready && (
                    <PlayButton
                        sample={sample}
                        code={examiner.voice}
                        id={id}
                        name={voice.name(examiner.voice, voices)}
                    />
                )}
                <div className="min-w-0">
                    <h2 className="truncate font-sans text-lg leading-snug font-extrabold">
                        {name}
                    </h2>
                    <p
                        role={status === 'CONVERTING' ? 'status' : undefined}
                        className="text-muted-foreground truncate text-sm font-semibold"
                    >
                        {ready
                            ? `${voice.name(examiner.voice, voices)} · ${voice.accent(examiner.voice)}`
                            : t(
                                  status === 'CONVERTING'
                                      ? 'converting'
                                      : 'broken',
                              )}
                    </p>
                </div>
            </div>
            {(status === 'FAILED' || share.error || unheard) && (
                <div className="px-3.5 pb-3.5">
                    <FormError>
                        {share.error
                            ? message(share.error)
                            : unheard
                              ? all('voice.failed')
                              : t(reason ? `failed.${reason}` : 'failed.other')}
                    </FormError>
                </div>
            )}
            {open === 'edit' && (
                <Edit
                    examiner={examiner}
                    sample={sample}
                    onClose={() => {
                        sample.stop();
                        setOpen(null);
                    }}
                />
            )}
            <Remove
                examiner={examiner}
                open={open === 'delete'}
                onClose={() => setOpen(null)}
            />
        </li>
    );
}

function NameField({
    value,
    onChange,
}: {
    value: string;
    onChange: (name: string) => void;
}) {
    const t = useTranslations('speaking.examiners');
    const id = useId();
    return (
        <div className="grid gap-2">
            <Label htmlFor={id} className="font-extrabold">
                {t('name')}
            </Label>
            <Input
                id={id}
                value={value}
                maxLength={60}
                placeholder={t('nameExample')}
                onChange={({ target }) => onChange(target.value)}
            />
        </div>
    );
}

function Edit({
    examiner,
    sample,
    onClose,
}: {
    examiner: ExaminerInfo;
    sample: VoiceSample;
    onClose: () => void;
}) {
    const t = useTranslations('speaking.examiners');
    const message = useErrorMessage();
    const save = useSaveExaminer();
    const [name, setName] = useState(examiner.name);
    const [voice, setVoice] = useState(examiner.voice);
    return (
        <Dialog open onOpenChange={(on) => !on && onClose()}>
            <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-2xl">
                <DialogHeader>
                    <DialogTitle>{t('editTitle')}</DialogTitle>
                    <DialogDescription className="sr-only">
                        {t('editText')}
                    </DialogDescription>
                </DialogHeader>
                <form
                    className="grid gap-6"
                    onSubmit={(event) => {
                        event.preventDefault();
                        save.mutate(
                            { id: examiner.id, name: name.trim(), voice },
                            { onSuccess: onClose },
                        );
                    }}
                >
                    <NameField value={name} onChange={setName} />
                    <div className="grid gap-3">
                        <p className="font-extrabold">{t('voice')}</p>
                        <VoiceList
                            value={voice}
                            sample={sample}
                            onChange={setVoice}
                        />
                    </div>
                    <FormError>{save.error && message(save.error)}</FormError>
                    <MorphButton
                        type="submit"
                        className="justify-self-end"
                        disabled={!name.trim()}
                        phase={save.isPending ? 'busy' : 'idle'}
                        busyLabel={t('saving')}
                    >
                        {t('save')}
                    </MorphButton>
                </form>
            </DialogContent>
        </Dialog>
    );
}

function Remove({
    examiner,
    open,
    onClose,
}: {
    examiner: ExaminerInfo;
    open: boolean;
    onClose: () => void;
}) {
    const t = useTranslations('speaking.examiners');
    const content = useTranslations('content');
    const message = useErrorMessage();
    const remove = useDeleteExaminer();
    return (
        <AlertDialog
            open={open}
            onOpenChange={(on) => {
                remove.reset();
                if (!on) onClose();
            }}
        >
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>
                        {t('deleteTitle', { name: examiner.name })}
                    </AlertDialogTitle>
                    <AlertDialogDescription>
                        {t('deleteText')}
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <FormError>{remove.error && message(remove.error)}</FormError>
                <AlertDialogFooter>
                    <AlertDialogCancel>{content('cancel')}</AlertDialogCancel>
                    <MorphButton
                        variant="destructive"
                        phase={remove.isPending ? 'busy' : 'idle'}
                        busyLabel={t('deleting')}
                        onClick={() => remove.mutate(examiner.id)}
                    >
                        {t('delete')}
                    </MorphButton>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}

/** From photos with Avaturn, or from a file that somebody has already. */
function Maker({
    open,
    onOpen,
}: {
    open: boolean;
    onOpen: (open: boolean) => void;
}) {
    const t = useTranslations('speaking.examiners');
    const voice = useTranslations('speaking.voice');
    const message = useErrorMessage();
    const [percent, setPercent] = useState(0);
    const create = useCreateExaminer(setPercent);
    const [name, setName] = useState('');
    const [gender, setGender] = useState<Voice['gender']>('FEMALE');
    const [avaturn, setAvaturn] = useState(false);
    const [problem, setProblem] = useState<
        'size' | 'type' | 'mute' | 'download'
    >();
    const picker = useRef<HTMLInputElement>(null);

    function close() {
        setAvaturn(false);
        setProblem(undefined);
        onOpen(false);
    }
    function send(file: Blob) {
        setPercent(0);
        create.mutate(
            { file, name: name.trim(), voice: FIRST_VOICES[gender] },
            {
                onSuccess: () => {
                    setName('');
                    close();
                },
            },
        );
    }
    function pick(file?: File) {
        if (!file) return;
        create.reset();
        const known = /\.(glb|vrm)$/i.test(file.name);
        setProblem(
            !known ? 'type' : file.size > MAX_BYTES ? 'size' : undefined,
        );
        if (known && file.size <= MAX_BYTES) send(file);
    }
    const nameless = !name.trim();
    const way =
        'focus-visible:ring-ring/50 hover:border-ring hover:bg-accent grid content-start justify-items-start gap-3 rounded-3xl border-2 p-5 text-left transition-colors outline-none focus-visible:ring-[3px] disabled:pointer-events-none disabled:opacity-50';
    return (
        <Dialog
            open={open}
            // A file on its way must not be lost to a click beside the window.
            onOpenChange={(on) =>
                on ? onOpen(true) : !create.isPending && close()
            }
        >
            <DialogContent
                className={
                    avaturn
                        ? 'max-h-[96svh] overflow-y-auto sm:max-w-5xl'
                        : 'max-h-[92svh] overflow-y-auto sm:max-w-xl'
                }
            >
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        {t('new')}
                        <HelpTip about={t('photosTitle')}>
                            <b>{t('photosTitle')}.</b> {t('photosText')}
                        </HelpTip>
                    </DialogTitle>
                    <DialogDescription>{t('photosTitle')}</DialogDescription>
                </DialogHeader>
                {avaturn && !create.isPending ? (
                    <Avaturn
                        onExport={({ url, canSpeak }) => {
                            create.reset();
                            setProblem(canSpeak ? undefined : 'mute');
                            if (!canSpeak) return;
                            fetch(url)
                                .then((answer) => {
                                    if (!answer.ok) throw new Error();
                                    return answer.blob();
                                })
                                .then(send, () => setProblem('download'));
                        }}
                    />
                ) : create.isPending ? (
                    <div role="status" className="grid gap-3 py-8">
                        <Progress
                            value={percent}
                            aria-label={t('sending')}
                            className="bg-muted *:bg-skill-speaking h-3"
                        />
                        <p className="text-center font-bold">{t('sending')}</p>
                    </div>
                ) : (
                    <div className="grid gap-5">
                        <NameField value={name} onChange={setName} />
                        <div className="flex items-center gap-4">
                            <p className="font-extrabold">{t('voice')}</p>
                            <Segments
                                label={t('voice')}
                                value={gender}
                                items={[
                                    { value: 'FEMALE', text: voice('female') },
                                    { value: 'MALE', text: voice('male') },
                                ]}
                                onChange={setGender}
                            />
                        </div>
                        <div className="grid gap-3 sm:grid-cols-2">
                            <button
                                type="button"
                                disabled={nameless}
                                className={way}
                                onClick={() => setAvaturn(true)}
                            >
                                <Camera
                                    aria-hidden
                                    className="text-skill-speaking size-8"
                                />
                                <span className="text-lg leading-tight font-extrabold">
                                    {t('photos')}
                                </span>
                                <span className="text-muted-foreground text-sm font-semibold">
                                    Avaturn
                                </span>
                            </button>
                            <button
                                type="button"
                                disabled={nameless}
                                className={way}
                                onClick={() => picker.current?.click()}
                            >
                                <FileUp
                                    aria-hidden
                                    className="text-info size-8"
                                />
                                <span className="text-lg leading-tight font-extrabold">
                                    {t('file')}
                                </span>
                                <span className="text-muted-foreground text-sm font-semibold">
                                    GLB, VRM · 50 MB
                                </span>
                            </button>
                        </div>
                        <input
                            ref={picker}
                            type="file"
                            accept=".glb,.vrm"
                            aria-label={t('file')}
                            className="hidden"
                            onChange={({ target }) => {
                                pick(target.files?.[0]);
                                target.value = '';
                            }}
                        />
                    </div>
                )}
                <FormError>
                    {problem
                        ? t(`problem.${problem}`)
                        : create.error && message(create.error)}
                </FormError>
            </DialogContent>
        </Dialog>
    );
}
