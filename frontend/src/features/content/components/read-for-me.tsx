import { FileText, FileUp, LoaderCircle, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { ClaimFreeAi } from '@/components/claim-free-ai';
import { useExamText } from '@/components/exam/exam-labels';
import { FormError } from '@/components/form-error';
import { ListState } from '@/components/list-state';
import { Note } from '@/components/note';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { MorphButton } from '@/components/ui/morph-button';
import { Progress } from '@/components/ui/progress';
import { Textarea } from '@/components/ui/textarea';
import { useFeatureUses } from '@/lib/billing/use-my-plan';
import { sources } from '@/lib/exam/exam-structure';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import { cn } from '@/lib/utils';
import type { AiImport, StartAiImport } from '../api/ai-imports';
import { useAiImport, useAiImportActions } from '../hooks/use-ai-import';
import { titleSchema } from '../schemas/test';
import {
    accept,
    addFiles,
    goodRange,
    isPdf,
    maxText,
    titleOf,
    type SourceFile,
} from '../utils/source-files';
import { Choices } from './choices';

/** A new file cannot be read any better the second time. */
const hopeless = (error: AiImport['error']) =>
    !!error &&
    error !== 'FILE_TOO_SLOW' &&
    (error.startsWith('FILE_') ||
        ['TOO_LONG', 'NO_TEXT', 'NO_TEST'].includes(error));

/** BandUp reads the test: from files or pasted text to a draft, in the background. */
export function ReadForMe() {
    const { overview, current } = useAiImport();
    return (
        <ListState query={overview} rows={1}>
            {({ enabled, access }) =>
                current ? (
                    <AiImportStatus />
                ) : (
                    <Start enabled={enabled} counted={access !== null} />
                )
            }
        </ListState>
    );
}

/** How the import is going, the same in the dialog and on the page. Nothing without an import. */
export function AiImportStatus({ className }: { className?: string }) {
    const t = useTranslations('content.read');
    const message = useErrorMessage();
    const { current, offline } = useAiImport();
    const { retry, forget, dismiss } = useAiImportActions();
    if (!current) return null;
    const { id, title, status, step, stepsDone, stepsTotal, testId } = current;
    const running = status === 'EXTRACTING';
    const busy = retry.isPending || forget.isPending;
    return (
        <section
            aria-label={t('status')}
            className={cn(
                'bg-muted grid min-w-0 gap-3 rounded-2xl p-4 md:p-5',
                status === 'FAILED' && 'bg-warning-soft',
                status === 'COMPLETED' && 'bg-success-soft',
                className,
            )}
        >
            <div role="status" className="grid min-w-0 gap-1">
                <p className="flex items-center gap-2 font-extrabold">
                    {running && (
                        <LoaderCircle
                            aria-hidden
                            className="text-brand-text size-5 shrink-0 animate-spin motion-reduce:animate-none"
                        />
                    )}
                    {t(`state.${status as 'EXTRACTING'}`)}
                </p>
                <p className="break-words">{title}</p>
                {status === 'FAILED' && (
                    <p className="break-words">
                        {t(`failure.${current.error ?? 'AI_FAILED'}`, {
                            file: current.errorFile ?? '',
                        })}{' '}
                        {t('returned')}
                    </p>
                )}
                {status === 'COMPLETED' && <p>{t('check')}</p>}
            </div>
            {running && (
                <div className="grid gap-1.5">
                    <Progress
                        aria-label={t('status')}
                        value={percent(step, stepsDone, stepsTotal)}
                    />
                    <p className="text-muted-foreground text-sm font-semibold">
                        {step
                            ? t(`step.${step}`, {
                                  done: stepsDone,
                                  total: stepsTotal,
                              })
                            : t('step.waiting')}{' '}
                        {offline ? t('offline') : t('leave')}
                    </p>
                </div>
            )}
            {!running && (
                <div className="flex flex-wrap gap-2">
                    {status === 'COMPLETED' ? (
                        <>
                            <Button size="sm" asChild>
                                <Link href={`/my/tests/${testId}`}>
                                    {t('open')}
                                </Link>
                            </Button>
                            <Button variant="ghost" size="sm" onClick={dismiss}>
                                {t('another')}
                            </Button>
                        </>
                    ) : (
                        <>
                            {!hopeless(current.error) && (
                                <MorphButton
                                    size="sm"
                                    phase={retry.isPending ? 'busy' : 'idle'}
                                    busyLabel={t('starting')}
                                    disabled={busy}
                                    onClick={() => retry.mutate(id)}
                                >
                                    {t('again')}
                                </MorphButton>
                            )}
                            <Button
                                variant="outline"
                                size="sm"
                                disabled={busy}
                                onClick={() => forget.mutate(id)}
                            >
                                {t('forget')}
                            </Button>
                        </>
                    )}
                </div>
            )}
            {!!(retry.error ?? forget.error) && (
                <FormError>{message(retry.error ?? forget.error)}</FormError>
            )}
        </section>
    );
}

/** Copying is most of the work. */
function percent(step: AiImport['step'], done: number, total: number) {
    const part = total ? done / total : 0;
    if (step === 'READING') return 5 + part * 5;
    if (step === 'TRANSCRIBING') return 10 + part * 25;
    if (step === 'OUTLINE') return 35;
    return step === 'COPYING' ? 45 + part * 50 : 2;
}

function Start({ enabled, counted }: { enabled: boolean; counted: boolean }) {
    const t = useTranslations('content');
    const read = useTranslations('content.read');
    const message = useErrorMessage();
    const id = useId();
    const { uses } = useFeatureUses('AI_TEST_IMPORT', counted);
    const { start } = useAiImportActions();
    const [examCode, setExam] = useState<StartAiImport['examCode']>('VSTEP');
    const [from, setFrom] = useState<'files' | 'text'>('files');
    const [files, setFiles] = useState<SourceFile[]>([]);
    const [text, setText] = useState('');
    const [answers, setAnswers] = useState('');
    const [title, setTitle] = useState<string>();
    const [sourceType, setSource] =
        useState<StartAiImport['sourceType']>('BOOK');
    const [sourceRef, setRef] = useState('');
    const [wrong, setWrong] = useState<'title' | 'source' | 'range' | 'long'>();
    const [sent, setSent] = useState<number | null>(null);
    const abort = useRef<AbortController>(undefined);
    const titleInput = useRef<HTMLInputElement>(null);
    const busy = start.isPending;

    useEffect(() => () => abort.current?.abort(), []);

    if (!enabled) return <Note title={read('off')}>{read('offText')}</Note>;
    if (counted && uses?.status === 'CLAIM_REQUIRED')
        return (
            <ClaimFreeAi title={read('claimTitle')}>
                {read('claimText')}
            </ClaimFreeAi>
        );
    if (counted && uses && uses.status !== 'AVAILABLE') return <Spent />;

    // Named like the first file with a test until somebody types.
    const first = files.find(({ role }) => role === 'TEST') ?? files[0];
    const name = title ?? (first ? titleOf(first.file.name) : '');

    function submit(event: FormEvent) {
        event.preventDefault();
        if (busy) return;
        start.reset();
        const fromFiles = from === 'files';
        if (!titleSchema.safeParse(name).success) {
            titleInput.current?.focus();
            return setWrong('title');
        }
        if (
            fromFiles
                ? !files.some(({ role }) => role === 'TEST')
                : !text.trim()
        )
            return setWrong('source');
        if (fromFiles && !files.every(goodRange)) return setWrong('range');
        if (!fromFiles && text.length + answers.length > maxText)
            return setWrong('long');
        setWrong(undefined);
        abort.current = new AbortController();
        setSent(fromFiles ? 0 : null);
        start.mutate(
            {
                examCode,
                title: name.trim(),
                sourceType,
                sourceRef: sourceRef.trim() || undefined,
                files: fromFiles ? files : [],
                text: fromFiles ? undefined : text,
                answers: fromFiles ? undefined : answers,
                signal: abort.current.signal,
                onProgress: setSent,
            },
            { onSettled: () => setSent(null) },
        );
    }

    return (
        <form
            noValidate
            onSubmit={submit}
            className="grid min-w-0 gap-5"
            aria-busy={busy}
        >
            <Uses counted={counted} />
            <Choices
                label={t('paste.exam')}
                value={examCode}
                options={{ VSTEP: 'VSTEP', IELTS: 'IELTS' }}
                onChange={setExam}
            />
            <Choices
                label={read('from')}
                value={from}
                options={{ files: read('fromFiles'), text: read('fromText') }}
                onChange={(next) => {
                    setFrom(next);
                    setWrong(undefined);
                }}
            />
            {from === 'files' ? (
                <Files files={files} onChange={setFiles} disabled={busy} />
            ) : (
                <>
                    <div className="grid gap-2">
                        <Label htmlFor={`${id}-text`}>{read('text')}</Label>
                        <Textarea
                            id={`${id}-text`}
                            value={text}
                            onChange={({ target }) => setText(target.value)}
                            placeholder={read('textExample')}
                            className="field-sizing-fixed h-44"
                        />
                    </div>
                    <div className="grid gap-2">
                        <Label htmlFor={`${id}-answers`}>
                            {read('answers')}
                        </Label>
                        <Textarea
                            id={`${id}-answers`}
                            value={answers}
                            onChange={({ target }) => setAnswers(target.value)}
                            placeholder={read('answersExample')}
                            className="field-sizing-fixed h-24"
                        />
                    </div>
                </>
            )}
            <div className="grid gap-2">
                <Label htmlFor={`${id}-title`}>{t('field.title')}</Label>
                <Input
                    ref={titleInput}
                    id={`${id}-title`}
                    value={name}
                    maxLength={200}
                    aria-invalid={wrong === 'title'}
                    aria-describedby={`${id}-wrong`}
                    onChange={({ target }) => setTitle(target.value)}
                />
            </div>
            <Choices
                label={t('field.sourceType')}
                value={sourceType}
                options={
                    Object.fromEntries(
                        sources.map((code) => [code, t(`source.${code}`)]),
                    ) as Record<StartAiImport['sourceType'], string>
                }
                onChange={setSource}
            />
            <div className="grid gap-2">
                <Label htmlFor={`${id}-ref`}>{t('field.sourceRef')}</Label>
                <Input
                    id={`${id}-ref`}
                    value={sourceRef}
                    maxLength={1000}
                    placeholder={t('field.sourceRefExample')}
                    onChange={({ target }) => setRef(target.value)}
                />
            </div>
            <p className="text-muted-foreground text-sm font-semibold">
                {read.rich('privacy', {
                    link: (chunks) => (
                        <Link
                            href="/privacy"
                            target="_blank"
                            className="text-brand-text underline"
                        >
                            {chunks}
                        </Link>
                    ),
                })}
            </p>
            <div id={`${id}-wrong`} className="empty:hidden">
                {(wrong || !!start.error) && (
                    <FormError>
                        {wrong === 'title'
                            ? t('validation.title')
                            : wrong
                              ? read(`wrong.${wrong}`)
                              : message(start.error)}
                    </FormError>
                )}
            </div>
            {sent !== null && sent < 100 && (
                <Progress value={sent} aria-label={read('sending')} />
            )}
            <MorphButton
                type="submit"
                phase={busy ? 'busy' : 'idle'}
                busyLabel={read(
                    sent !== null && sent < 100 ? 'sending' : 'starting',
                )}
                className="justify-self-start"
            >
                {read('start')}
            </MorphButton>
        </form>
    );
}

/** What it costs, and that the other two ways are free. */
function Uses({ counted }: { counted: boolean }) {
    const t = useTranslations('content.read');
    const text = useExamText();
    const { uses } = useFeatureUses('AI_TEST_IMPORT', counted);
    return (
        <p className="bg-info-soft rounded-2xl px-4 py-3 font-semibold">
            {[
                !counted
                    ? t('unlimited')
                    : uses &&
                      (uses.resetsAt
                          ? t('leftUntil', {
                                left: uses.left,
                                quota: uses.quota,
                                date: text.date(uses.resetsAt),
                            })
                          : t('left', {
                                left: uses.left,
                                quota: uses.quota,
                            })),
                counted && t('free'),
            ]
                .filter(Boolean)
                .join(' ')}
        </p>
    );
}

function Spent() {
    const t = useTranslations('content.read');
    const text = useExamText();
    const { uses } = useFeatureUses('AI_TEST_IMPORT');
    return (
        <Note
            title={
                uses?.status === 'EXHAUSTED'
                    ? t('usedTitle', { quota: uses.quota })
                    : t('lockedTitle')
            }
        >
            {[
                uses?.status === 'EXHAUSTED' &&
                    uses.resetsAt &&
                    t('usedText', { date: text.date(uses.resetsAt) }),
                t('free'),
            ]
                .filter(Boolean)
                .join(' ')}
        </Note>
    );
}

function Files({
    files,
    onChange,
    disabled,
}: {
    files: SourceFile[];
    onChange: (files: SourceFile[]) => void;
    disabled: boolean;
}) {
    const t = useTranslations('content.read');
    const [refusal, refuse] = useState<'type' | 'size' | 'count'>();
    const [over, setOver] = useState(false);
    const [opening, setOpening] = useState(false);
    const input = useRef<HTMLInputElement>(null);
    // Photos take a moment. A change in between would be lost.
    const locked = disabled || opening;

    async function add(added: File[]) {
        if (locked || !added.length) return;
        setOpening(true);
        const next = await addFiles(files, added);
        setOpening(false);
        if (typeof next === 'string') return refuse(next);
        refuse(undefined);
        onChange(next);
    }
    const change = (id: string, next: Partial<SourceFile>) =>
        onChange(
            files.map((one) => (one.id === id ? { ...one, ...next } : one)),
        );

    return (
        <div className="grid min-w-0 gap-3">
            <Label
                onDragOver={(event) => {
                    event.preventDefault();
                    setOver(true);
                }}
                onDragLeave={() => setOver(false)}
                onDrop={(event) => {
                    event.preventDefault();
                    setOver(false);
                    void add([...event.dataTransfer.files]);
                }}
                className={cn(
                    'focus-within:border-ring focus-within:ring-ring/50 hover:border-ring hover:bg-accent border-input bg-card grid cursor-pointer justify-items-center gap-2 rounded-2xl border-2 border-dashed px-4 py-6 text-center transition-colors focus-within:ring-[3px]',
                    over && 'border-primary bg-accent',
                )}
            >
                <FileUp aria-hidden className="text-brand-text size-8" />
                <span className="font-extrabold">
                    {t(opening ? 'opening' : 'choose')}
                </span>
                <span className="text-muted-foreground text-sm font-semibold">
                    {t('limit')}
                </span>
                <Input
                    ref={input}
                    type="file"
                    multiple
                    accept={accept}
                    disabled={disabled}
                    className="sr-only"
                    onChange={({ target }) => {
                        void add([...(target.files ?? [])]);
                        // Or choosing a removed file again would do nothing.
                        target.value = '';
                    }}
                />
            </Label>
            {refusal && <FormError>{t(`refusal.${refusal}`)}</FormError>}
            {files.length > 0 && (
                <ul aria-label={t('files')} className="grid gap-3">
                    {files.map((file) => (
                        <FileRow
                            key={file.id}
                            source={file}
                            disabled={locked}
                            onChange={(next) => change(file.id, next)}
                            onRemove={() => {
                                onChange(
                                    files.filter(({ id }) => id !== file.id),
                                );
                                // The button that was pressed is gone.
                                input.current?.focus();
                            }}
                        />
                    ))}
                </ul>
            )}
        </div>
    );
}

function FileRow({
    source,
    disabled,
    onChange,
    onRemove,
}: {
    source: SourceFile;
    disabled: boolean;
    onChange: (next: Partial<SourceFile>) => void;
    onRemove: () => void;
}) {
    const t = useTranslations('content.read');
    const id = useId();
    const page = (value: string) => (value ? Math.trunc(Number(value)) : null);
    return (
        <li className="border-border grid min-w-0 gap-3 rounded-2xl border-2 p-3">
            <div className="flex min-w-0 items-center gap-2">
                <FileText
                    aria-hidden
                    className="text-brand-text size-5 shrink-0"
                />
                <span className="min-w-0 flex-1 font-bold break-words">
                    {source.file.name}
                </span>
                <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    disabled={disabled}
                    aria-label={t('remove', { file: source.file.name })}
                    onClick={onRemove}
                >
                    <X />
                </Button>
            </div>
            <Choices
                label={t('role')}
                value={source.role}
                options={{
                    TEST: t('roles.TEST'),
                    ANSWERS: t('roles.ANSWERS'),
                }}
                onChange={(role) => onChange({ role })}
            />
            {isPdf(source.type) && (
                <fieldset disabled={disabled} className="grid gap-2">
                    <legend className="mb-2 text-sm font-bold">
                        {t('pages')}
                    </legend>
                    <div className="flex flex-wrap items-center gap-2">
                        <PageInput
                            id={`${id}-from`}
                            label={t('fromPage')}
                            placeholder="1"
                            value={source.fromPage}
                            wrong={!goodRange(source)}
                            onChange={(value) =>
                                onChange({ fromPage: page(value) })
                            }
                        />
                        <PageInput
                            id={`${id}-to`}
                            label={t('toPage')}
                            placeholder={t('lastPage')}
                            value={source.toPage}
                            wrong={!goodRange(source)}
                            onChange={(value) =>
                                onChange({ toPage: page(value) })
                            }
                        />
                    </div>
                </fieldset>
            )}
        </li>
    );
}

function PageInput({
    id,
    label,
    value,
    wrong,
    placeholder,
    onChange,
}: {
    id: string;
    label: string;
    value: number | null;
    wrong: boolean;
    placeholder: string;
    onChange: (value: string) => void;
}) {
    return (
        <div className="flex items-center gap-2">
            <Label htmlFor={id} className="font-semibold">
                {label}
            </Label>
            <Input
                id={id}
                type="number"
                inputMode="numeric"
                min={1}
                max={10_000}
                value={value ?? ''}
                placeholder={placeholder}
                aria-invalid={wrong}
                onChange={({ target }) => onChange(target.value)}
                className="w-24"
            />
        </div>
    );
}
