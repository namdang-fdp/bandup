'use client';

import {
    CircleUserRound,
    FileUp,
    LoaderCircle,
    Pencil,
    Trash2,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useRef, useState } from 'react';
import { FormError } from '@/components/form-error';
import { ListState } from '@/components/list-state';
import { Note } from '@/components/note';
import {
    AlertDialog,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { MorphButton } from '@/components/ui/morph-button';
import { Progress } from '@/components/ui/progress';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Workspace } from '@/components/workspace';
import { useAccount } from '@/lib/auth/use-account';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import type { ExaminerInfo } from '../api/speaking';
import {
    useCreateExaminer,
    useDeleteExaminer,
    useExaminers,
    useSaveExaminer,
    useShareExaminer,
} from '../hooks/use-examiners';
import { voiceOf } from '../utils/voices';
import { Avaturn } from './avaturn';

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
    return (
        <Workspace
            title={t('title')}
            description={t('text')}
            back={{ href: '/speaking', text: all('title') }}
        >
            <ListState query={examiners}>
                {({ examiners: found, voices, left }) => (
                    <>
                        {found.length > 0 && (
                            <ul className="grid gap-4 md:grid-cols-2">
                                {found.map((examiner) => (
                                    <li key={examiner.id}>
                                        <Item
                                            examiner={examiner}
                                            voices={voices}
                                        />
                                    </li>
                                ))}
                            </ul>
                        )}
                        {left > 0 ? (
                            <Maker voices={voices} left={left} />
                        ) : (
                            <Note tone="quiet" title={t('fullTitle')}>
                                {t(
                                    found.some(({ mine }) => mine)
                                        ? 'fullText'
                                        : 'closedText',
                                )}
                            </Note>
                        )}
                    </>
                )}
            </ListState>
        </Workspace>
    );
}

function useVoiceText() {
    const t = useTranslations('speaking');
    return (code: string) => {
        const voice = voiceOf(code);
        return voice
            ? `${voice.name} · ${t(`setup.accent.${voice.accent}`)}`
            : code;
    };
}

function Item({
    examiner,
    voices,
}: {
    examiner: ExaminerInfo;
    voices: string[];
}) {
    const t = useTranslations('speaking.examiners');
    const message = useErrorMessage();
    const voice = useVoiceText();
    const { session } = useAccount();
    const share = useShareExaminer();
    const [editing, setEditing] = useState(false);
    const { id, name, mine, shared, status, error } = examiner;
    const reason = reasons.find((code) => code === error);
    return (
        <Card className="h-full gap-4 px-5 py-5">
            <div className="flex items-start gap-4">
                <span className="bg-skill-speaking-soft text-skill-speaking grid size-12 shrink-0 place-items-center rounded-2xl">
                    {status === 'CONVERTING' ? (
                        <LoaderCircle
                            aria-hidden
                            className="size-6 animate-spin motion-reduce:animate-none"
                        />
                    ) : (
                        <CircleUserRound aria-hidden className="size-6" />
                    )}
                </span>
                <div className="min-w-0 flex-1">
                    <h2 className="font-sans text-lg leading-snug font-extrabold break-words">
                        {name}
                    </h2>
                    <p className="text-muted-foreground text-sm font-semibold">
                        {voice(examiner.voice)}
                    </p>
                </div>
                {shared && (
                    <Badge variant="secondary" className="rounded-full">
                        {t('shared')}
                    </Badge>
                )}
            </div>
            {status === 'CONVERTING' && (
                <p role="status" className="font-semibold">
                    {t('converting')}
                </p>
            )}
            {status === 'FAILED' && (
                <FormError>
                    {t(reason ? `failed.${reason}` : 'failed.other')}
                </FormError>
            )}
            {mine && (
                <div className="mt-auto flex flex-wrap items-center gap-2 border-t pt-3">
                    {status === 'READY' && (
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setEditing(true)}
                        >
                            <Pencil aria-hidden />
                            {t('edit')}
                        </Button>
                    )}
                    <Remove examiner={examiner} />
                    {status === 'READY' &&
                        session.permissions.includes('content:publish') && (
                            <Label className="ml-auto min-h-11 cursor-pointer gap-3 font-bold select-auto">
                                {t('share')}
                                <Switch
                                    checked={shared}
                                    disabled={share.isPending}
                                    onCheckedChange={(on) =>
                                        share.mutate({ id, shared: on })
                                    }
                                />
                            </Label>
                        )}
                    <FormError>{share.error && message(share.error)}</FormError>
                </div>
            )}
            <Edit
                key={String(editing)}
                examiner={examiner}
                voices={voices}
                open={editing}
                onOpen={setEditing}
            />
        </Card>
    );
}

function Fields({
    name,
    voice,
    voices,
    onName,
    onVoice,
}: {
    name: string;
    voice: string;
    voices: string[];
    onName: (name: string) => void;
    onVoice: (voice: string) => void;
}) {
    const t = useTranslations('speaking.examiners');
    const text = useVoiceText();
    const id = useId();
    return (
        <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid content-start gap-2">
                <Label htmlFor={`${id}-name`}>{t('name')}</Label>
                <Input
                    id={`${id}-name`}
                    value={name}
                    maxLength={60}
                    onChange={({ target }) => onName(target.value)}
                />
            </div>
            <div className="grid content-start gap-2">
                <Label htmlFor={`${id}-voice`}>{t('voice')}</Label>
                <Select value={voice} onValueChange={onVoice}>
                    <SelectTrigger id={`${id}-voice`} className="h-11! w-full">
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        {voices.map((code) => (
                            <SelectItem key={code} value={code}>
                                {text(code)}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            </div>
        </div>
    );
}

function Edit({
    examiner,
    voices,
    open,
    onOpen,
}: {
    examiner: ExaminerInfo;
    voices: string[];
    open: boolean;
    onOpen: (open: boolean) => void;
}) {
    const t = useTranslations('speaking.examiners');
    const message = useErrorMessage();
    const save = useSaveExaminer();
    const [name, setName] = useState(examiner.name);
    const [voice, setVoice] = useState(examiner.voice);
    return (
        <Dialog open={open} onOpenChange={onOpen}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>{t('editTitle')}</DialogTitle>
                    <DialogDescription>{t('editText')}</DialogDescription>
                </DialogHeader>
                <form
                    className="grid gap-5"
                    onSubmit={(event) => {
                        event.preventDefault();
                        save.mutate(
                            { id: examiner.id, name: name.trim(), voice },
                            { onSuccess: () => onOpen(false) },
                        );
                    }}
                >
                    <Fields
                        {...{ name, voice, voices }}
                        onName={setName}
                        onVoice={setVoice}
                    />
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

function Remove({ examiner }: { examiner: ExaminerInfo }) {
    const t = useTranslations('speaking.examiners');
    const content = useTranslations('content');
    const message = useErrorMessage();
    const remove = useDeleteExaminer();
    return (
        <AlertDialog onOpenChange={() => remove.reset()}>
            <AlertDialogTrigger asChild>
                <Button variant="ghost" size="sm">
                    <Trash2 aria-hidden />
                    {t('delete')}
                </Button>
            </AlertDialogTrigger>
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
function Maker({ voices, left }: { voices: string[]; left: number }) {
    const t = useTranslations('speaking.examiners');
    const message = useErrorMessage();
    const [percent, setPercent] = useState(0);
    const create = useCreateExaminer(setPercent);
    const [name, setName] = useState('');
    const [voice, setVoice] = useState(voices[0]);
    const [open, setOpen] = useState(false);
    const [problem, setProblem] = useState<
        'size' | 'type' | 'mute' | 'download'
    >();
    const picker = useRef<HTMLInputElement>(null);

    function send(file: Blob) {
        setPercent(0);
        create.mutate(
            { file, name: name.trim(), voice },
            {
                onSuccess: () => {
                    setName('');
                    setOpen(false);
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
    return (
        <Card className="gap-5 px-6">
            <div>
                <h2 className="text-2xl">{t('newTitle')}</h2>
                <p className="text-muted-foreground font-semibold text-pretty">
                    {t('newText', { left })}
                </p>
            </div>
            <Fields
                {...{ name, voice, voices }}
                onName={setName}
                onVoice={setVoice}
            />
            <Note title={t('photosTitle')}>{t('photosText')}</Note>
            <FormError>
                {problem
                    ? t(`problem.${problem}`)
                    : create.error && message(create.error)}
            </FormError>
            {create.isPending ? (
                <div role="status" className="grid gap-2">
                    <Progress
                        value={percent}
                        aria-label={t('sending')}
                        className="bg-muted *:bg-skill-speaking h-2"
                    />
                    <p className="font-semibold">{t('sending')}</p>
                </div>
            ) : (
                <div className="flex flex-wrap items-center gap-3">
                    <Button
                        disabled={nameless}
                        aria-expanded={open}
                        onClick={() => setOpen(!open)}
                    >
                        <CircleUserRound aria-hidden className="size-5" />
                        {t(open ? 'closeAvaturn' : 'openAvaturn')}
                    </Button>
                    <Button
                        variant="outline"
                        disabled={nameless}
                        onClick={() => picker.current?.click()}
                    >
                        <FileUp aria-hidden />
                        {t('file')}
                    </Button>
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
                    {nameless && (
                        <p className="text-muted-foreground text-sm font-semibold">
                            {t('nameFirst')}
                        </p>
                    )}
                </div>
            )}
            {open && !create.isPending && (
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
            )}
        </Card>
    );
}
